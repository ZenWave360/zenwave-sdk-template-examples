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

/** True if the input or output has @skip: the sets do not declare it, it is hand-written. */
function _isSkipped(type) {
  return !!(type && type.options && type.options.skip);
}

/** The service inputs that the aggregate file declares: all but the ones with @skip. */
function declaredInputs(entity, zdl) {
  return serviceInputs(entity, zdl).filter(function (name) { return !_isSkipped(zdl.inputs[name]); });
}

/** The error outputs that the aggregate file declares: all but the ones with @skip. */
function declaredOutputs(entity, zdl) {
  return errorOutputs(entity, zdl).filter(function (name) { return !_isSkipped(zdl.outputs[name]); });
}

/** True if the aggregate file declares the search criteria input: it exists and has no @skip. */
function declaresCriteria(name, zdl) {
  return !!(name && zdl.inputs[name] && !_isSkipped(zdl.inputs[name]));
}

/**
 * Inputs and outputs with @skip that the methods of the aggregate use: `[{name, validated}]`. The aggregate file
 * exports them from `domain/<name>.ts`, a hand-written file; `validated` ones also need their `assert<Name>`.
 */
function skippedTypes(entity, zdl) {
  const inputs = serviceInputs(entity, zdl);
  const names = inputs.concat(errorOutputs(entity, zdl));
  _entityServices(entity, zdl).forEach(function (service) {
    Object.values(service.methods).forEach(function (method) {
      if (method.parameter && methodRole(method, service) === 'list') names.push(method.parameter);
    });
  });
  return names.filter(function (name, i) {
    return names.indexOf(name) === i && _isSkipped(zdl.inputs[name] || zdl.outputs[name]);
  }).map(function (name) { return { name: name, validated: inputs.indexOf(name) >= 0 }; });
}

/** Enum types the aggregate file reads: its fields, its owned entities and the inputs it declares, once each. */
function declaredEnums(entity, zdl) {
  const names = fieldEnums(entity, zdl);
  declaredInputs(entity, zdl).forEach(function (input) {
    _addEnums(names, zdl.inputs[input].fields);
  });
  return names;
}

/** True if the aggregate fields or the inputs its file declares have a field of the ZDL type. */
function usesType(entity, type, zdl) {
  let found = false;
  const check = function (field) {
    if (field.type === type) found = true;
  };
  Object.values(entity.fields).forEach(check);
  declaredInputs(entity, zdl).forEach(function (input) {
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

/** Alternative events of a method (`withEvents [A | B]`), as `deps.events.a(...) or deps.events.b(...)` strings. */
function methodEventAlternatives(method) {
  return _list(method.withEvents).filter(function (e) { return typeof e !== 'string'; }).map(function (e) {
    return Array.from(e).map(function (name) { return 'deps.events.' + _uncap(name) + '(...)'; }).join(' or ');
  });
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

/** True if the event has an `id` field (its Kafka key). */
function eventHasId(event) {
  return !!event.fields.id;
}

/** True if the @lifecycle field of the entity is required (never null). */
function lifecycleRequired(entity) {
  const field = entity.lifecycle ? entity.fields[entity.lifecycle.field] : null;
  return !!(field && field.validations && field.validations.required);
}


/** Aggregate whose domain folder holds the enum: the first one whose fields, owned entities or service inputs use it, else the first aggregate (an enum only in events). */
function _enumOwner(enumName, zdl) {
  const aggregates = Object.values(zdl.entities).filter(function (e) { return e.options && e.options.aggregate; });
  const owner = aggregates.find(function (a) { return entityEnums(a, zdl).indexOf(enumName) >= 0; });
  return owner || aggregates[0];
}

/** Folder (kebab-case) of the aggregate whose domain/ holds the enum file. */
function enumFolder(enumName, zdl) {
  const owner = _enumOwner(enumName, zdl);
  return owner ? owner.kebabCase : '';
}

/** Import directory of the enum from a file of the aggregate: localDir (its own domain/) when it owns the enum, else srcDir + '<owner>/domain/'. */
function enumDir(enumName, entity, zdl, localDir, srcDir) {
  const folder = enumFolder(enumName, zdl);
  return folder === entity.kebabCase ? localDir : srcDir + folder + '/domain/';
}

// --- integration events: each event is declared in the domain/events.ts of one aggregate, each service
// publishes its events through a facade (application/<s>-events.ts), one Kafka producer (src/event-publisher.ts)

function _uncap(name) {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function _aggregates(zdl) {
  return Object.values(zdl.entities).filter(function (e) { return e.options && e.options.aggregate; });
}

/** Every event of the service methods, alternatives (`[A | B]`) included, once each. */
function serviceAllEvents(service) {
  const names = [];
  Object.values(service.methods).forEach(function (method) {
    _list(method.withEvents).forEach(function (e) {
      _list(e).forEach(function (name) { if (names.indexOf(name) < 0) names.push(name); });
    });
  });
  return names;
}

/** Entity a @copy event is built from; null without @copy, or when it copies the fields of another event, input or output (a @skip base). */
function eventCopySource(event, zdl) {
  const copy = event.options && event.options.copy;
  return (copy && zdl.entities[copy]) || null;
}

/** Aggregate whose domain/events.ts declares the event: its @copy aggregate, else the aggregate of the first service that emits it, else the first aggregate. */
function _eventOwner(eventName, zdl) {
  const event = zdl.events[eventName];
  const source = eventCopySource(event, zdl);
  if (source && source.options.aggregate) return source;
  const service = Object.values(zdl.services).find(function (s) { return serviceAllEvents(s).indexOf(eventName) >= 0; });
  if (service) return zdl.entities[service.aggregates[0]];
  return _aggregates(zdl)[0];
}

/** Events declared in the domain/events.ts of the aggregate. */
function aggregateEvents(entity, zdl) {
  return Object.values(zdl.events).filter(function (event) {
    const owner = _eventOwner(event.name, zdl);
    return owner && owner.name === entity.name;
  });
}

function hasAggregateEvents(entity, zdl) {
  return aggregateEvents(entity, zdl).length > 0;
}

/** Aggregates with a domain/events.ts, for the app-wide IntegrationEvent union. */
function eventAggregates(zdl) {
  return _aggregates(zdl).filter(function (a) { return hasAggregateEvents(a, zdl); });
}

/** Class name of the aggregate that declares the event: the CloudEvents `ce-source`. */
function eventSource(event, zdl) {
  return _eventOwner(event.name, zdl).className;
}

/** Import directory of the event's domain/events.ts from a file of the aggregate (localDir when it declares it). */
function eventDir(eventName, entity, zdl, localDir, srcDir) {
  const owner = _eventOwner(eventName, zdl);
  return owner.kebabCase === entity.kebabCase ? localDir : srcDir + owner.kebabCase + '/domain/';
}

/** Enums the payload types and @copy builders of the aggregate's events use: { name, dir, value } (value: the `<enum>Name` function is needed). */
function eventEnumImports(entity, zdl) {
  const found = {};
  const order = [];
  function add(name, value) {
    if (!found[name]) { found[name] = { name: name, dir: enumDir(name, entity, zdl, './', '../../'), value: false }; order.push(name); }
    if (value) found[name].value = true;
  }
  aggregateEvents(entity, zdl).forEach(function (event) {
    const copy = !!eventCopySource(event, zdl);
    Object.values(event.fields).forEach(function (field) {
      if (field.isEnum) add(field.type, copy);
      if (field.isEntity && zdl.entities[field.type]) {
        Object.values(zdl.entities[field.type].fields).forEach(function (nested) { if (nested.isEnum) add(nested.type, copy); });
      }
    });
  });
  return order.map(function (name) { return found[name]; });
}

/** Aggregates the @copy builders of the aggregate's events read: { className, dir }. */
function eventCopySources(entity, zdl) {
  const names = [];
  aggregateEvents(entity, zdl).forEach(function (event) {
    const source = eventCopySource(event, zdl);
    if (source && names.indexOf(source.name) < 0) names.push(source.name);
  });
  return names.map(function (name) {
    const source = zdl.entities[name];
    return { className: source.className, dir: source.kebabCase === entity.kebabCase ? './' : '../../' + source.kebabCase + '/domain/' };
  });
}

/**
 * Facade methods of a service, one per event it emits: { name, eventName, kind, param, type }.
 * kind: copy (built from the @copy aggregate), payload (the event has an `id`, its Kafka key), keyed (key, payload).
 */
function serviceEventMethods(service, zdl) {
  return serviceAllEvents(service).map(function (eventName) {
    const event = zdl.events[eventName];
    const source = eventCopySource(event, zdl);
    if (source) {
      return { name: _uncap(eventName), builder: 'build' + eventName, eventName: eventName, kind: 'copy', param: source.instanceName, type: source.className };
    }
    return { name: _uncap(eventName), builder: 'build' + eventName, eventName: eventName, kind: eventHasId(event) ? 'payload' : 'keyed', param: 'payload', type: event.className + 'Payload' };
  });
}

/** Imports of the facade, grouped by events.ts: { dir, builders, types } (dirs relative to src/<a>/application/). */
function serviceEventImports(service, zdl) {
  const aggregate = zdl.entities[service.aggregates[0]];
  const groups = [];
  function group(dir) {
    let g = groups.find(function (x) { return x.dir === dir; });
    if (!g) { g = { dir: dir, builders: [], types: [] }; groups.push(g); }
    return g;
  }
  serviceEventMethods(service, zdl).forEach(function (m) {
    const g = group(eventDir(m.eventName, aggregate, zdl, '../domain/', '../../'));
    g.builders.push({ name: m.name, alias: m.builder });
    if (m.kind !== 'copy') g.types.push(m.type);
  });
  return groups;
}

/** Aggregates the facade's @copy methods take, other than the facade's own aggregate type import: { className, dir }. */
function serviceEventCopyTypes(service, zdl) {
  const aggregate = zdl.entities[service.aggregates[0]];
  const seen = [];
  serviceEventMethods(service, zdl).forEach(function (m) {
    if (m.kind === 'copy' && seen.indexOf(m.type) < 0) seen.push(m.type);
  });
  return seen.map(function (className) {
    const source = Object.values(zdl.entities).find(function (e) { return e.className === className; });
    return { className: className, file: source.kebabCase === aggregate.kebabCase ? '../domain/' + source.kebabCase : '../../' + source.kebabCase + '/domain/' + source.kebabCase };
  });
}

function hasServiceEvents(service) {
  return serviceAllEvents(service).length > 0;
}

function _defaultValue(field, zdl) {
  if (!(field.validations && field.validations.required)) return 'null';
  if (field.isEnum) return "'" + Object.values(zdl.enums[field.type].values)[0].name + "'";
  switch (field.type) {
    case 'String': return "''";
    case 'Integer': case 'Long': case 'Float': case 'Double': return '0';
    case 'BigDecimal': return "'0'";
    case 'Boolean': return 'false';
    default: return 'null as never';
  }
}

function _required(field) {
  return !!(field.validations && field.validations.required);
}

/** Value of an event payload field from the saved aggregate or the method input (same name and type), else a default (todo). */
function _payloadValue(field, method, aggregate, zdl, saved) {
  const sources = [];
  if (saved) sources.push({ fields: aggregate.fields, ref: saved });
  const input = method.parameter && zdl.inputs[method.parameter];
  if (input) sources.push({ fields: input.fields, ref: 'input' });
  for (let i = 0; i < sources.length; i++) {
    const from = sources[i].fields[field.name];
    if (!from || from.type !== field.type || from.isArray !== field.isArray || from.isEntity || field.isEntity) continue;
    if (_required(field) && !_required(from)) continue;
    const ref = sources[i].ref + '.' + field.name;
    if (field.isEnum) return { expr: _required(from) ? _uncap(field.type) + 'Name(' + ref + ')' : ref + ' == null ? null : ' + _uncap(field.type) + 'Name(' + ref + ')', enumName: field.type };
    return { expr: ref };
  }
  return { expr: _defaultValue(field, zdl), todo: true };
}

/**
 * Facade call that publishes an event from a generated service body: `deps.events.x(saved)` for @copy events of the
 * aggregate, else the payload from the saved aggregate or the input, defaults marked TODO. role delete: no saved aggregate.
 */
function eventCall(eventName, method, service, options) {
  const zdl = options.data.root.zdl;
  const aggregate = zdl.entities[service.aggregates[0]];
  const role = methodRole(method, service);
  const saved = role === 'delete' ? null : 'saved';
  const event = zdl.events[eventName];
  const source = eventCopySource(event, zdl);
  const name = 'deps.events.' + _uncap(eventName);
  if (source) {
    return source.name === aggregate.name && saved ? name + '(' + saved + ');' : '// TODO: ' + name + '(' + source.instanceName + ');';
  }
  const lines = [];
  let todo = false;
  Object.values(event.fields).forEach(function (field) {
    let value;
    if (field.name === 'id') value = { expr: saved ? saved + '.id' : 'id' };
    else value = _payloadValue(field, method, aggregate, zdl, saved);
    if (value.todo) todo = true;
    lines.push('        ' + (value.expr === field.name ? field.name : field.name + ': ' + value.expr) + ',');
  });
  const key = eventHasId(event) ? '' : (saved ? saved + '.id' : 'id') + ', ';
  const head = (todo ? '// TODO: payload fields the aggregate and the input do not have\n      ' : '') + name + '(' + key;
  if (lines.length === 0) return head + '{});';
  return head + '{\n' + lines.join('\n') + '\n      });';
}

/** Enums whose `<enum>Name` function the generated service bodies call to fill event payloads. */
function serviceEventEnums(service, zdl) {
  const aggregate = zdl.entities[service.aggregates[0]];
  const names = [];
  Object.values(service.methods).forEach(function (method) {
    const saved = methodRole(method, service) === 'delete' ? null : 'saved';
    methodEvents(method).forEach(function (eventName) {
      const event = zdl.events[eventName];
      if (eventCopySource(event, zdl)) return;
      Object.values(event.fields).forEach(function (field) {
        if (field.name === 'id') return;
        const value = _payloadValue(field, method, aggregate, zdl, saved);
        if (value.enumName && names.indexOf(value.enumName) < 0) names.push(value.enumName);
      });
    });
  });
  return names;
}

/** Kafka topics of the events (`@asyncapi({ topic })`, default `events`): { key, name }. */
function eventTopics(zdl) {
  const topics = [];
  Object.values(zdl.events).forEach(function (event) {
    const name = eventTopic(event);
    if (!topics.find(function (t) { return t.name === name; })) {
      topics.push({ key: _topicKey(name), name: name });
    }
  });
  return topics;
}

/** Kafka topic of the event. */
function eventTopic(event) {
  return (event.options && event.options.asyncapi && event.options.asyncapi.topic) || 'events';
}

function _topicKey(name) {
  return name.replace(/[^A-Za-z0-9]+(.)?/g, function (_m, c) { return c ? c.toUpperCase() : ''; }).replace(/^./, function (c) { return c.toLowerCase(); });
}

/** Key of the event's topic in `config.topics`. */
function eventTopicKey(event) {
  return _topicKey(eventTopic(event));
}

/** Enums the REST DTO mapping uses: { name, toName } (`<enum>FromName` always; `<enum>Name` when the aggregate DTO sends it). */
function dtoEnumImports(entity, zdl) {
  const found = {};
  const order = [];
  function add(fields, toName) {
    Object.values(fields).forEach(function (field) {
      if (!field.isEnum) return;
      if (!found[field.type]) { found[field.type] = { name: field.type, toName: false }; order.push(field.type); }
      if (toName) found[field.type].toName = true;
    });
  }
  add(entity.fields, true);
  _list(entity.relationships).forEach(function (rel) {
    if (rel.ownerSide && zdl.entities[rel.otherEntityName]) add(zdl.entities[rel.otherEntityName].fields, true);
  });
  serviceInputs(entity, zdl).forEach(function (input) { add(zdl.inputs[input].fields, false); });
  return order.map(function (name) { return found[name]; });
}

/** True if the DTO mapping reads an enum by name (enumValue): an enum field of the aggregate or of a service input. */
function dtoReadsEnums(entity, zdl) {
  if (aggregateEnums(entity).length > 0) return true;
  return serviceInputs(entity, zdl).some(function (input) {
    return Object.values(zdl.inputs[input].fields).some(function (field) { return field.isEnum; });
  });
}
