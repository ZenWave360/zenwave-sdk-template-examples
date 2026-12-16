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

/** The one `to` state of the method @transition ('' when it has none, or several: the body picks one). */
function transitionTo(method) {
  const to = method.transition ? method.transition.to : null;
  return typeof to === 'string' ? to : '';
}

/** The `to` states of a @transition with several (`to: [CAPTURED, CAPTURE_FAILED]`), as `CAPTURED or CAPTURE_FAILED`; '' otherwise. */
function transitionToChoices(method) {
  const to = method.transition ? method.transition.to : null;
  if (!to || typeof to === 'string') return '';
  const names = Array.from(to);
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' or ' + names[names.length - 1] : names.join('');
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
  if (transitionTo(method)) return transitionTo(method);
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
      return (role === 'action' || role === 'update') && !!transitionTo(method);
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

// --- Command outcomes (spec:dsl-kotlin/command-outcomes#co-r12): errors of the method union as Error subclasses.

/**
 * TypeScript class of a method error: `<Error>Error`, unless the name already ends in `Error` and the error is
 * not an output (an output keeps its name for the type of its data, so `GatewayError` gets `GatewayErrorError`).
 */
function errorClassName(name, output) {
  return /Error$/.test(name) && !output ? name : name + 'Error';
}

/** Errors of a method: `[{name, output, commit, className}]`, `commit` true when in `@commitOn`. */
function commandErrors(method) {
  return Array.from(helpers.zdl.methodErrors(method)).map(function (error) {
    return { name: error.name, output: !!error.output, commit: !!error.commit, className: errorClassName(error.name, !!error.output) };
  });
}

/** Class names of the `@commitOn` errors of a method: the transaction commits when one is thrown. */
function commitOnClasses(method) {
  return commandErrors(method).filter(function (e) { return e.commit; }).map(function (e) { return e.className; });
}

/** True if a method of the service lists errors in `@commitOn`. */
function hasCommitOn(service) {
  return Object.values(service.methods).some(function (method) { return commitOnClasses(method).length > 0; });
}

/** Distinct errors of the methods of the aggregate services, in declaration order: `[{name, output, className}]`. */
function aggregateErrors(entity, zdl) {
  const seen = {};
  const result = [];
  _entityServices(entity, zdl).forEach(function (service) {
    Object.values(service.methods).forEach(function (method) {
      commandErrors(method).forEach(function (error) {
        if (seen[error.name]) return;
        seen[error.name] = true;
        result.push({ name: error.name, output: error.output, className: error.className });
      });
    });
  });
  return result;
}

/** True if a method of the aggregate services declares errors. */
function hasAggregateErrors(entity, zdl) {
  return aggregateErrors(entity, zdl).length > 0;
}

/** True if a method of the service declares errors. */
function serviceHasCommandErrors(service) {
  return Object.values(service.methods).some(function (method) { return commandErrors(method).length > 0; });
}

/** Distinct errors of the service methods with their HTTP status (`@post(errors: { VoidFailed: 409 })`, else 422). */
function serviceErrorStatuses(service) {
  const seen = {};
  const result = [];
  Object.values(service.methods).forEach(function (method) {
    commandErrors(method).forEach(function (error) {
      if (seen[error.name]) return;
      seen[error.name] = true;
      result.push({ name: error.name, status: helpers.zdl.errorHttpStatus(method, error.name) });
    });
  });
  return result;
}

const _TS_TYPES = {
  String: 'string', TextBlob: 'string', LocalDate: 'string', BigDecimal: 'string',
  Integer: 'number', Long: 'number', Float: 'number', Double: 'number',
  Boolean: 'boolean', Blob: 'Buffer', AnyBlob: 'Buffer', ImageBlob: 'Buffer',
};

/**
 * What a method returns (spec:dsl-kotlin/command-outcomes#co-r13): 'none', 'blob' (a single Blob, AnyBlob or
 * ImageBlob: a binary download), 'primitive' (a standard field type), 'aggregate', or 'other'.
 */
function returnKind(method, service) {
  if (!method.returnType) return 'none';
  if (helpers.zdl.isBlobReturnType(method)) return 'blob';
  if (_TS_TYPES[method.returnType]) return 'primitive';
  return method.returnType === service.aggregates[0] ? 'aggregate' : 'other';
}

/** TypeScript type of what a method returns, `null` included when it is optional (`Long?`). */
function returnTsType(method, service) {
  if (!method.returnType) return 'void';
  const base = _TS_TYPES[method.returnType] || (method.returnType === service.aggregates[0] ? method.returnType : 'unknown');
  return base + (method.returnTypeIsArray ? '[]' : '') + (method.returnTypeIsOptional ? ' | null' : '');
}

/** Outputs used as errors by the aggregate services: the types of the error data. */
function errorOutputs(entity, zdl) {
  return aggregateErrors(entity, zdl).filter(function (e) { return e.output && zdl.outputs[e.name]; }).map(function (e) { return e.name; });
}

/** Class names of the `@commitOn` errors of the service methods, once each. */
function serviceCommitOnClasses(service) {
  const names = [];
  Object.values(service.methods).forEach(function (method) {
    commitOnClasses(method).forEach(function (name) { if (names.indexOf(name) < 0) names.push(name); });
  });
  return names;
}

/** Events a method always emits: the names of its `withEvents`, without alternatives (`[A | B]`, the body picks one). */
function methodEvents(method) {
  return _list(method.withEvents).filter(function (e) { return typeof e === 'string'; });
}

/** Alternative events of a method (`withEvents [A | B]`), as `A | B` strings. */
function methodEventAlternatives(method) {
  return _list(method.withEvents).filter(function (e) { return typeof e !== 'string'; }).map(function (e) { return Array.from(e).join(' | '); });
}

/** Events the service methods always emit, once each. */
function serviceEvents(service) {
  const names = [];
  Object.values(service.methods).forEach(function (method) {
    methodEvents(method).forEach(function (name) { if (names.indexOf(name) < 0) names.push(name); });
  });
  return names;
}

function _words(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
}

/**
 * JSDoc of a generated service function (create from an input, command, or a stub), with one `@throws` line per error
 * of the method (spec:dsl-kotlin/command-outcomes#co-r12).
 */
function methodDoc(method, service, options) {
  const zdl = options.data.root.zdl;
  const aggregate = zdl.entities[service.aggregates[0]];
  const role = methodRole(method, service);
  let summary;
  if (role === 'create') summary = 'Creates the ' + _words(aggregate.className) + ' from the input; fields it does not have start empty.';
  else if (role === 'action' || role === 'update') {
    summary = 'Command on an existing ' + _words(aggregate.className) + (method.transition && aggregate.lifecycle ? '; its @transition is checked against the current ' + aggregate.lifecycle.field : '') + '.';
  } else summary = 'TODO: implement ' + method.name + '.';
  const errors = commandErrors(method);
  if (errors.length === 0) return '/** ' + summary + ' */';
  const lines = ['/**', '     * ' + summary];
  errors.forEach(function (e) {
    lines.push('     * @throws ' + e.className + ' ' + e.name + (e.commit ? ': commits the transaction (@commitOn)' : ': rolls back'));
  });
  lines.push('     */');
  return lines.join('\n');
}

/** Enum types of the scalar fields of the aggregate itself, once each. */
function aggregateEnums(entity) {
  const names = [];
  _addEnums(names, entity.fields);
  return names;
}

/** Enum types of the fields of the events, once each (payloads carry their names). */
function eventEnums(zdl) {
  const names = [];
  Object.values(zdl.events).forEach(function (event) { _addEnums(names, event.fields); });
  return names;
}

/** True if the event has an `id` field (its Kafka key). */
function eventHasId(event) {
  return !!event.fields.id;
}

/** True if the @lifecycle field of the entity is required (never null). */
function lifecycleRequired(entity) {
  const field = entity.lifecycle ? entity.fields[entity.lifecycle.field] : null;
  return !!(field && field.validations && field.validations.required);
}

/** Folder (kebab-case) of the aggregate of the first service: where app.ts imports the IntegrationEvent type from (every events.ts declares the same union). */
function firstServiceAggregateFolder(zdl) {
  const service = Object.values(zdl.services)[0];
  return service ? zdl.entities[service.aggregates[0]].kebabCase : '';
}
