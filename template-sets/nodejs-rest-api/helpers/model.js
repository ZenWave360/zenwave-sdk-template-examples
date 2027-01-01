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

/**
 * What the backend writes in the body of a method: its role (`zdl.methodRole` of the SDK), or 'other', a stub, when the role does
 * not say enough to write it: what it returns is not the aggregate, or a list has an id, or an input and no page.
 */
function generatedBody(method, service, zdl) {
  const role = helpers.zdl.methodRole(method, service, zdl);
  const returns = returnKind(method, service);
  const returnsOne = returns === 'aggregate' && !method.returnTypeIsArray;
  const isKnown = {
    list: returns === 'aggregate' && !method.paramId && (helpers.zdl.isMethodPaginated(method) || !method.parameter),
    create: returnsOne, get: true, delete: returns === 'none',
    update: returns === 'none' || returnsOne, action: returns === 'none' || returnsOne, other: false,
  };
  return isKnown[role] ? role : 'other';
}

function _isPaged(method, service, zdl) {
  return helpers.zdl.isMethodPaginated(method) && generatedBody(method, service, zdl) === 'list';
}

// { method, body } of each method of the services of the aggregate
function _bodies(entity, zdl) {
  return _entityServices(entity, zdl).flatMap(function (service) {
    return Object.values(service.methods).map(function (method) {
      return { method: method, body: generatedBody(method, service, zdl), isPaged: _isPaged(method, service, zdl) };
    });
  });
}

/** True if the aggregate has a list by pages (@paginated). */
function isPaginated(entity, zdl) {
  return _bodies(entity, zdl).some(function (m) { return m.isPaged; });
}

/** The input with the criteria of the list by pages, or null. */
function searchCriteria(entity, zdl) {
  const paged = _bodies(entity, zdl).filter(function (m) { return m.isPaged && m.method.parameter; })[0];
  return paged ? String(paged.method.parameter) : null;
}

/** True if the aggregate has a list without pages: all of them. */
function listsAll(entity, zdl) {
  return _bodies(entity, zdl).some(function (m) { return m.body === 'list' && !m.isPaged; });
}

/** True if the method takes the aggregate itself, its write model. */
function takesAggregate(method, service) {
  return method.parameter === service.aggregates[0];
}

/**
 * The conditions of the search, one for each criterion with something stored: a text is looked for in the column of its name, or in
 * the `member` of a JSON array; another value `isEqual` to the column of its name and type. `cast` is its type in SQL, if it needs one.
 */
function searchConditions(entity, zdl) {
  const criteria = searchCriteria(entity, zdl);
  return Object.values(criteria ? zdl.inputs[criteria].fields : {}).map(function (criterion) {
    const name = String(criterion.name);
    const column = entity.fields[name];
    const isText = criterion.type === 'String' || criterion.type === 'TextBlob';
    if (column && !column.isArray && !isNested(column)) {
      const isSame = isText ? tsPrimitive(column.type) === 'string' && column.type !== 'LocalDate' && column.type !== 'BigDecimal' : String(column.type) === String(criterion.type);
      return isSame ? { name: name, column: _column(name), isEqual: !isText, cast: { LocalDate: '::date', BigDecimal: '::numeric' }[criterion.type] || '' } : null;
    }
    const json = isText && !column ? Object.values(entity.fields).filter(function (f) { return f.isArray && isNested(f) && zdl.entities[f.type].fields[name]; })[0] : null;
    return json ? { name: name, column: _column(json.name), member: name } : null;
  }).filter(Boolean);
}

/** True when the search has a text, that matches by a part of it. */
function hasTextCriteria(entity, zdl) {
  return searchConditions(entity, zdl).some(function (c) { return !c.isEqual; });
}

function _column(name) {
  return helpers.naming.snakeCase(name);
}

/**
 * What the bodies of a service use: `write` the write model of the aggregate, `update` its version and the changes of what it
 * owns, `guard` the check of the states, `lifecycle` the values of its states, `criteria` and `paginated`, and its `inputs`.
 */
function serviceUses(service, zdl) {
  const entity = zdl.entities[service.aggregates[0]];
  const methods = Object.values(service.methods).map(function (m) { return { method: m, body: generatedBody(m, service, zdl) }; });
  const some = function (test) { return methods.some(test); };
  const isChange = function (m) { return m.body === 'update' || m.body === 'action'; };
  const guard = some(function (m) { return isChange(m) && _from(m.method).length > 0; });
  return {
    write: some(function (m) { return takesAggregate(m.method, service); }),
    update: some(function (m) { return isChange(m) && takesAggregate(m.method, service); }),
    guard: !!entity.lifecycle && guard,
    lifecycle: !!entity.lifecycle && (guard || some(function (m) { return m.body === 'create' || (isChange(m) && !!transitionTo(m.method)); })),
    paginated: isPaginated(entity, zdl), criteria: searchCriteria(entity, zdl), inputs: serviceInputs(entity, zdl),
  };
}

/** True if the method takes one of the inputs that the aggregate file declares: even a stub validates it. */
function takesInput(method, service, zdl) {
  return serviceInputs(zdl.entities[service.aggregates[0]], zdl).indexOf(method.parameter) >= 0;
}

function _from(method) {
  return Array.from(helpers.zdl.transitionFrom(method));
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

/** Names of the inputs of the methods: not the aggregate, nor the criteria of a list by pages. */
function serviceInputs(entity, zdl) {
  const names = [];
  _entityServices(entity, zdl).forEach(function (service) {
    Object.values(service.methods).forEach(function (method) {
      const input = method.parameter;
      if (input && input !== entity.name && !_isPaged(method, service, zdl) && zdl.inputs[input] && names.indexOf(input) < 0) {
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

// the types inside the fields, and those inside them, once each
function _addNested(types, fields, zdl) {
  Object.values(fields).forEach(function (field) {
    const type = isNested(field) ? zdl.entities[field.type] || zdl.inputs[field.type] : null;
    if (type && types.indexOf(type) < 0) {
      types.push(type);
      _addNested(types, type.fields, zdl);
    }
  });
  return types;
}

/** The nested types of the aggregate, stored as JSON, without those of what it owns. */
function aggregateNestedTypes(entity, zdl) {
  return _addNested([], entity.fields, zdl);
}

/** The nested types that the aggregate file declares: those of the aggregate and of its inputs. */
function nestedTypes(entity, zdl) {
  const types = aggregateNestedTypes(entity, zdl);
  declaredInputs(entity, zdl).forEach(function (input) { _addNested(types, zdl.inputs[input].fields, zdl); });
  return types;
}

/** The entities that the aggregate owns: `{ name, relationship, entity }`, by the name of their field. */
function ownedRows(entity, zdl) {
  return _list(entity.relationships).filter(function (rel) { return rel.ownerSide && zdl.entities[rel.otherEntityName]; })
    .map(function (rel) { return { name: String(rel.fieldName), relationship: rel, entity: zdl.entities[rel.otherEntityName] }; });
}

/** The fields that a command may write: all but the one of the @lifecycle, which only the transitions change. */
function writtenFields(entity) {
  return Object.values(entity.fields).filter(function (f) { return !entity.lifecycle || entity.lifecycle.field !== f.name; });
}

/** All that the aggregate file checks, as `[{ fields }]`: the aggregate, its inputs, the nested types and what it owns. */
function checkedTypes(entity, zdl) {
  return [{ fields: writtenFields(entity) }].concat(
    declaredInputs(entity, zdl).map(function (input) { return zdl.inputs[input]; }), nestedTypes(entity, zdl),
    ownedRows(entity, zdl).map(function (row) { return row.entity; }));
}

/** The entities that are tables of the aggregate: itself and what it owns. */
function rowTypes(entity, zdl) {
  return [entity].concat(ownedRows(entity, zdl).map(function (row) { return row.entity; }));
}

/** The functions of infrastructure/database/json.ts that the repository of an aggregate calls. */
function jsonImports(entity, zdl) {
  const code = rowTypes(entity, zdl).flatMap(function (t) { return Object.values(t.fields); }).filter(isNested)
    .map(function (f) { return toRow(f, '') + fromRow(f); });
  const nested = aggregateNestedTypes(entity, zdl);
  nested.forEach(function (t) { Object.values(t.fields).forEach(function (f) { code.push(fromJson(f)); }); });
  const all = code.join(' ') + (nested.length > 0 ? ' readObject' : '');
  return ['isBoolean', 'isNumber', 'isString', 'readItems', 'readObject', 'readOptional', 'readValue', 'toJson']
    .filter(function (name) { return new RegExp('\\b' + name + '\\b').test(all); });
}

/** Enum types of the aggregate fields, its nested types and its owned entities, once each. */
function fieldEnums(entity, zdl) {
  const names = [];
  _addEnums(names, entity.fields);
  aggregateNestedTypes(entity, zdl).forEach(function (type) { _addEnums(names, type.fields); });
  ownedRows(entity, zdl).forEach(function (row) { _addEnums(names, row.entity.fields); });
  return names;
}

/** Enum types of the aggregate fields, its owned entities and its service inputs, once each. */
function entityEnums(entity, zdl) {
  const names = fieldEnums(entity, zdl);
  serviceInputs(entity, zdl).forEach(function (input) { _addEnums(names, zdl.inputs[input].fields); });
  nestedTypes(entity, zdl).forEach(function (type) { _addEnums(names, type.fields); });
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
      if (method.parameter && _isPaged(method, service, zdl)) names.push(method.parameter);
    });
  });
  return names.filter(function (name, i) {
    return names.indexOf(name) === i && _isSkipped(zdl.inputs[name] || zdl.outputs[name]);
  }).map(function (name) { return { name: name, validated: inputs.indexOf(name) >= 0 }; });
}

/**
 * Enums that the aggregate file reads, once each: `{ name, isChecked, isState }`; `isChecked` when a command writes one, `isState`
 * when a message names the states.
 */
function declaredEnums(entity, zdl) {
  const names = fieldEnums(entity, zdl);
  declaredInputs(entity, zdl).forEach(function (input) { _addEnums(names, zdl.inputs[input].fields); });
  nestedTypes(entity, zdl).forEach(function (type) { _addEnums(names, type.fields); });
  const checked = [];
  checkedTypes(entity, zdl).forEach(function (type) { _addEnums(checked, type.fields); });
  const hasGuard = hasTransitionGuard(entity, zdl);
  return names.map(function (name) {
    return { name: name, isChecked: checked.indexOf(name) >= 0, isState: hasGuard && name === lifecycleType(entity) };
  });
}

/** True if a method of the aggregate services restricts the lifecycle states it can run in. */
function hasTransitionGuard(entity, zdl) {
  return _entityServices(entity, zdl).some(function (service) { return serviceUses(service, zdl).guard; });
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
  if (isNested(field)) return 'null';
  if (field.isArray) return '[]';
  if (field.type === 'String') return "''";
  if (!(field.validations && field.validations.required)) return 'null';
  return { Integer: '0', Long: '0', Float: '0', Double: '0', Boolean: 'false', BigDecimal: "'0'" }[field.type] || 'null as never';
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

/**
 * What a method returns (spec:dsl-kotlin/command-outcomes#co-r13): 'none', 'blob' (a single Blob, AnyBlob or
 * ImageBlob: a binary download), 'primitive' (a standard field type), 'aggregate', or 'other'.
 */
function returnKind(method, service) {
  if (!method.returnType) return 'none';
  if (helpers.zdl.isBlobReturnType(method)) return 'blob';
  if (tsPrimitive(method.returnType)) return 'primitive';
  return method.returnType === service.aggregates[0] ? 'aggregate' : 'other';
}

/** TypeScript type of what a method returns, `null` included when it is optional (`Long?`). */
function returnTsType(method, service) {
  if (!method.returnType) return 'void';
  const base = tsPrimitive(method.returnType) || (method.returnType === service.aggregates[0] ? method.returnType : 'unknown');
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
    return Array.from(e).map(function (name) { return 'deps.events.' + helpers.naming.asInstanceName(name) + '(...)'; }).join(' or ');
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

/**
 * JSDoc of a generated service function (create from an input, command, or a stub), with one `@throws` line per error
 * of the method (spec:dsl-kotlin/command-outcomes#co-r12).
 */
function methodDoc(method, service, options) {
  const zdl = options.data.root.zdl;
  const aggregate = zdl.entities[service.aggregates[0]];
  const role = generatedBody(method, service, zdl);
  let summary;
  if (role === 'create') summary = 'Creates the ' + helpers.naming.humanize(aggregate.className, 'lower') + ' from the input; fields it does not have start empty.';
  else if (role === 'action' || role === 'update') {
    summary = 'Command on an existing ' + helpers.naming.humanize(aggregate.className, 'lower') + (method.transition && aggregate.lifecycle ? '; its @transition is checked against the current ' + aggregate.lifecycle.field : '') + '.';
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
      return { name: helpers.naming.asInstanceName(eventName), builder: 'build' + eventName, eventName: eventName, kind: 'copy', param: source.instanceName, type: source.className };
    }
    return { name: helpers.naming.asInstanceName(eventName), builder: 'build' + eventName, eventName: eventName, kind: eventHasId(event) ? 'payload' : 'keyed', param: 'payload', type: event.className + 'Payload' };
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
    if (field.isEnum) return { expr: _required(from) ? helpers.naming.asInstanceName(field.type) + 'Name(' + ref + ')' : ref + ' == null ? null : ' + helpers.naming.asInstanceName(field.type) + 'Name(' + ref + ')', enumName: field.type };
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
  const role = generatedBody(method, service, zdl);
  const saved = role === 'delete' ? null : 'saved';
  const event = zdl.events[eventName];
  const source = eventCopySource(event, zdl);
  const name = 'deps.events.' + helpers.naming.asInstanceName(eventName);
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
    const body = generatedBody(method, service, zdl);
    if (body === 'other') return;
    const saved = body === 'delete' ? null : 'saved';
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

/** Enums the REST DTO mapping uses: { name, toName, fromName }, which of its functions `<enum>Name` and `<enum>FromName`. */
function dtoEnumImports(entity, zdl) {
  const found = {};
  const add = function (fields, use) {
    Object.values(fields).filter(function (f) { return f.isEnum; }).forEach(function (f) {
      found[f.type] = found[f.type] || { name: f.type, toName: false, fromName: false };
      found[f.type][use] = true;
    });
  };
  add(entity.fields, 'toName');
  add(writtenFields(entity), 'fromName');
  ownedRows(entity, zdl).forEach(function (row) { add(row.entity.fields, 'toName'); add(row.entity.fields, 'fromName'); });
  serviceInputs(entity, zdl).forEach(function (input) { add(zdl.inputs[input].fields, 'fromName'); });
  return Object.values(found);
}

/** What the DTO mapping reads of a body: `enumValue` an enum by its name, `error` when something may not be valid. */
function dtoUses(entity, zdl) {
  const hasEnum = function (fields) { return Object.values(fields).some(function (f) { return f.isEnum; }); };
  const enumValue = hasEnum(writtenFields(entity)) || serviceInputs(entity, zdl).some(function (input) { return hasEnum(zdl.inputs[input].fields); });
  return { enumValue: enumValue, error: enumValue || isPaginated(entity, zdl) || ownedRows(entity, zdl).some(function (r) { return hasEnum(r.entity.fields); }) };
}
