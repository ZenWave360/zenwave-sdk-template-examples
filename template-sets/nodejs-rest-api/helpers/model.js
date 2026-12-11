// Model queries shared by the backend templates and the UI sets that include this one.
// Sandboxed JS: model maps and lists are read-only views (see TEMPLATE-SETS.md, "JS helpers").

function _list(value) {
  if (value == null) return [];
  if (typeof value === 'string') return [value];
  return Array.from(value);
}

function _entityServices(entity, zdl) {
  return Object.values(zdl.services).filter(function (s) {
    return s.aggregates[0] === entity.name;
  });
}

function _isScalar(field) {
  return !field.isArray && !field.isEntity && !(field.options && field.options.json);
}

/**
 * What a service method of the aggregate does, from its shape:
 * list (@paginated), get (id only, returns the aggregate, no transition), create (input, no id, returns
 * the aggregate), update (id + the aggregate, or an input of a method named update*), delete (id only,
 * no return), action (the other methods with an id), other (no generated behaviour).
 */
function methodRole(method, service) {
  const aggregate = service.aggregates[0];
  const returnsAggregate = method.returnType === aggregate && !method.returnTypeIsArray;
  if (method.options && method.options.paginated) return 'list';
  if (method.paramId) {
    if (!method.parameter) {
      if (!method.returnType) return method.transition ? 'action' : 'delete';
      return returnsAggregate && !method.transition ? 'get' : returnsAggregate ? 'action' : 'other';
    }
    if (method.returnType && !returnsAggregate) return 'other';
    return method.parameter === aggregate || /^update/.test(method.name) ? 'update' : 'action';
  }
  if (method.parameter && returnsAggregate) return 'create';
  return 'other';
}

/** `from` states of the method @transition, as a list of names (empty: any state). */
function transitionFrom(method) {
  return method.transition ? _list(method.transition.from) : [];
}

/** Enum type of the @lifecycle field of the entity ('' if it has none). */
function lifecycleType(entity) {
  return entity.lifecycle ? entity.fields[entity.lifecycle.field].type : '';
}

/** ' | null' for optional scalar fields that are not strings (strings are '' when empty). */
function nullable(field) {
  if (field.validations && field.validations.required) return '';
  if (field.type === 'String' || !_isScalar(field)) return '';
  return ' | null';
}

/** Names of the inputs used as the parameter of create, update and action methods (not the aggregate). */
function serviceInputs(entity, zdl) {
  const names = [];
  _entityServices(entity, zdl).forEach(function (service) {
    Object.values(service.methods).forEach(function (method) {
      const role = methodRole(method, service);
      const input = method.parameter;
      if (input && input !== entity.name && role !== 'list' && zdl.inputs[input] && names.indexOf(input) < 0) {
        names.push(input);
      }
    });
  });
  return names;
}

function _addEnums(names, fields) {
  Object.values(fields).forEach(function (field) {
    if (field.isEnum && names.indexOf(field.type) < 0) names.push(field.type);
  });
}

/** Enum types of the aggregate fields and its owned entities, once each. */
function fieldEnums(entity, zdl) {
  const names = [];
  _addEnums(names, entity.fields);
  _list(entity.relationships).forEach(function (rel) {
    if (rel.ownerSide && zdl.entities[rel.otherEntityName]) {
      _addEnums(names, zdl.entities[rel.otherEntityName].fields);
    }
  });
  return names;
}

/** Enum types of the aggregate fields, its owned entities and its service inputs, once each. */
function entityEnums(entity, zdl) {
  const names = fieldEnums(entity, zdl);
  serviceInputs(entity, zdl).forEach(function (input) {
    _addEnums(names, zdl.inputs[input].fields);
  });
  return names;
}

/** True if the aggregate fields or the service inputs have a field of the ZDL type. */
function usesType(entity, type, zdl) {
  let found = false;
  const check = function (field) {
    if (field.type === type) found = true;
  };
  Object.values(entity.fields).forEach(check);
  serviceInputs(entity, zdl).forEach(function (input) {
    Object.values(zdl.inputs[input].fields).forEach(check);
  });
  return found;
}

/** True if a method of the aggregate services restricts the lifecycle states it can run in. */
function hasTransitionGuard(entity, zdl) {
  if (!entity.lifecycle) return false;
  return _entityServices(entity, zdl).some(function (service) {
    return Object.values(service.methods).some(function (method) {
      return transitionFrom(method).length > 0;
    });
  });
}

/**
 * Where the stored value of an aggregate field comes from when a method builds or changes it:
 * 'lifecycle' (set by @transition, or the initial state), 'input' (same name in the method input)
 * or 'none' (the existing value; empty when creating).
 */
function fieldSource(field, method, entity, zdl) {
  if (entity.lifecycle && entity.lifecycle.field === field.name) return 'lifecycle';
  const input = method.parameter && zdl.inputs[method.parameter];
  return input && input.fields[field.name] ? 'input' : 'none';
}

/** State a method moves the aggregate to: its @transition `to`, else the initial lifecycle state. */
function lifecycleTarget(method, entity) {
  if (method.transition && method.transition.to) return method.transition.to;
  return entity.lifecycle ? entity.lifecycle.initial : '';
}

/** Value for a field that nothing provides when an aggregate is created from an input. */
function emptyValue(field) {
  if (field.type === 'String') return "''";
  if (field.options && field.options.json) return 'null';
  if (!(field.validations && field.validations.required)) return 'null';
  return field.type === 'Integer' || field.type === 'Long' ? '0' : 'null as never';
}

/** True if a create or action method of the aggregate writes a lifecycle state (@transition `to`, or the initial one). */
function usesLifecycleValue(entity, zdl) {
  if (!entity.lifecycle) return false;
  return _entityServices(entity, zdl).some(function (service) {
    return Object.values(service.methods).some(function (method) {
      const role = methodRole(method, service);
      if (role === 'create') return true;
      return (role === 'action' || role === 'update') && !!(method.transition && method.transition.to);
    });
  });
}

/** True if a field of the aggregate itself has the ZDL type. */
function hasFieldOfType(entity, type) {
  return Object.values(entity.fields).some(function (field) {
    return field.type === type;
  });
}

/** True if the model declares integration events. */
function hasEvents(zdl) {
  return Object.keys(zdl.events).length > 0;
}

/** True if an event is built from an aggregate with @copy. */
function hasCopyEvents(zdl) {
  return Object.values(zdl.events).some(function (event) {
    return !!(event.options && event.options.copy);
  });
}

/** True if the aggregate owns entities (Prisma relations to include when loading it). */
function hasOwned(entity) {
  return _list(entity.relationships).some(function (rel) {
    return !!rel.ownerSide;
  });
}

/** True if an aggregate root of a service is @auditing (the actor is passed to its service). */
function hasAuditing(zdl) {
  return Object.values(zdl.services).some(function (service) {
    const entity = zdl.entities[service.aggregates[0]];
    return !!(entity && entity.options && entity.options.auditing);
  });
}
