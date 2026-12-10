// Port of the SDK BackendApplicationDefaultHelpers used by the Quarkus templates, including its support classes
// (LifecycleSupport, ServiceEventPlanner, MapperSupport, RepositoryIdSupport, CrudMethodSupport).
// Java signatures and model queries come from the SDK helper libraries java, zdl, naming (manifest `helpers:`).
// All helpers: files share one global scope, in manifest order; later definitions win.
// The model arrives as read-only views: never assign to it.
// Argument normalization at the start of each helper, as Java helpers behave: `options` is always the last
// argument (templates sometimes pass extra params the Java helpers ignored), and a missing first param is the
// current context (`this`); the SDK drops a written param that is the current context itself (reported).

// --- private

/** True for the options object the SDK appends to template calls. */
function _isOptions(value) { return !!value && typeof value === 'object' && value.data !== undefined && value.hash !== undefined && value.name !== undefined; }
/** The appended options (last argument) or the declared one (calls from other helpers). */
function _options(args, declared) { const last = args[args.length - 1]; return _isOptions(last) ? last : declared; }
/** Called from a template with no params left: the first param is the current context. */
function _onlyOptions(args) { return args.length === 1 && _isOptions(args[0]); }

/**
 * The object with its keys in java.util.HashMap iteration order (default capacity 16, load factor 0.75).
 * The SDK Java helpers build some maps with `new HashMap<>()` and templates iterate them: same order, same output.
 */
function _javaHashOrder(object, hashKey) {
  const keys = Object.keys(object);
  hashKey = hashKey || (key => key);
  let capacity = 16;
  while (keys.length > capacity * 0.75) capacity *= 2;
  const bucket = key => {
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
    return (h ^ (h >>> 16)) & (capacity - 1);
  };
  const result = {};
  keys.map((key, i) => [bucket(hashKey(key)), i, key]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(e => { result[e[2]] = object[e[2]]; });
  return result;
}

function _model(options) { return options.data.root.zdl; }

/** idJavaType option, else the BackendApplicationDefault default: Long for JPA, String otherwise. */
function _idJavaType(options) {
  const root = options.data.root;
  return root.idJavaType || (root.persistence === 'jpa' ? 'Long' : 'String');
}

function _hash(options, name, fallback) {
  const value = options.hash && options.hash[name];
  return value === undefined || value === null ? fallback : value;
}

function _byName(model, name) {
  return name ? (model.allEntitiesAndEnums || {})[name] : undefined;
}

/** `{{helper "artifact.type" method}}` or `{{helper method}}`: returns [artifactType, method, options]. */
function _artifactArgs(args) {
  const options = args[args.length - 1];
  const first = args.length > 1 ? args[0] : this;
  if (typeof first === 'string') return [first, args[1], options];
  return [null, first, options];
}

/** List or map values as an array (model collections may be either). */
function _values(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : Object.values(value);
}

function _list(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

// --- Java types and signatures (wrappers over the java library)

function javaType(field) { if (_onlyOptions(arguments)) field = this; return java.javaType(field); }

function fieldType(field, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) field = this;
  return java.fieldType(field, _hash(options, 'prefix', ''), _hash(options, 'suffix', ''));
}

function fieldTypeInitializer(field) { if (_onlyOptions(arguments)) field = this; return java.fieldTypeInitializer(field); }

function relationshipFieldType(relationship, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) relationship = this;
  return java.relationshipFieldType(relationship, _hash(options, 'prefix', ''), _hash(options, 'suffix', ''));
}

function relationshipFieldTypeInitializer(relationship) { if (_onlyOptions(arguments)) relationship = this; return java.relationshipFieldTypeInitializer(relationship); }

function populateField(field) { if (_onlyOptions(arguments)) field = this; return java.populateField(field); }

function methodParameterType(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this; return java.methodParameterType(method, _model(options)); }

function methodParametersSignature() {
  const [artifactType, method, options] = _artifactArgs.call(this, Array.from(arguments));
  return java.methodParametersSignature(_idJavaType(options), method, _model(options), artifactType);
}

function methodParametersCallSignature(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this;
  return java.methodParametersCallSignature(method, _model(options));
}

function returnType() {
  const [artifactType, method] = _artifactArgs.call(this, Array.from(arguments));
  return java.methodReturnType(method, artifactType);
}

function mapperInputSignature(inputType, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) inputType = this; return java.mapperInputSignature(inputType, _model(options)); }

function mapperInputCallSignature(inputType, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) inputType = this; return java.mapperInputCallSignature(inputType, _model(options)); }

function naturalIdsRepoMethodSignature(entity) { if (_onlyOptions(arguments)) entity = this; return java.naturalIdsRepoMethodSignature(entity); }

function naturalIdsRepoMethodCallSignature(entity) { if (_onlyOptions(arguments)) entity = this; return java.naturalIdsRepoMethodCallSignature(entity); }

function logMethodCall(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this;
  const parameters = methodParametersCallSignature(method, options);
  if (!parameters) return 'log.debug("Request ' + method.name + '");';
  const placeHolders = parameters.split(', ').map(() => '{}').join(' ');
  return 'log.debug("Request ' + method.name + ': ' + placeHolders + '", ' + parameters + ');';
}

// --- Model queries

function naturalIdFields(entity) { if (_onlyOptions(arguments)) entity = this; return zdl.naturalIdFields(entity); }

function methodEntity(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this; return zdl.methodEntity(method, _model(options)); }

function methodReturnEntity(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this; return _byName(_model(options), method.returnType) || null; }

function methodParameterFields(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this;
  const parameter = _byName(_model(options), method.parameter);
  return parameter && parameter.fields ? Object.values(parameter.fields) : [];
}

function findEntity(entityName, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) entityName = this;
  const entity = _byName(_model(options), entityName);
  if (!entity) return null;
  if (entity.type === 'entities') return entity;
  if (entity.type === 'aggregates') return findEntity(entity.aggregateRoot, options);
  return null;
}

function findEntityAggregate(entityName, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) entityName = this;
  const aggregate = Object.values(_model(options).aggregates || {}).find(a => a.aggregateRoot === entityName);
  return aggregate ? aggregate.name : null;
}

function isAggregate(entityName, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) entityName = this;
  const entity = (_model(options).entities || {})[entityName];
  const options_ = (entity && entity.options) || {};
  return options_.aggregate === true || !!options_.lifecycle || findEntityAggregate(entityName, options) !== null;
}

function findAggregates(entities, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) entities = this;
  return _list(entities).filter(entity => isAggregate(entity.name, options));
}

function findAggregateInputs(aggregate) { if (_onlyOptions(arguments)) aggregate = this;
  return Array.from(new Set(Object.values(aggregate.commands || {}).map(c => c.parameter).filter(p => p)));
}

/** Which method-body partial renders a service method, and its model (aggregate commands, entity, crud method). */
function findAggregateCommandsForMethod(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this;
  const commands = zdl.findAggregateCommandsForMethod(method, _model(options));
  if (commands.length === 0) return { templateFile: 'aggregates-void-methodBody' };
  if (commands.length === 1) {
    const { aggregate, entity, command, crudMethod } = commands[0];
    if (aggregate && command) return { templateFile: 'aggregates-commands-methodBody', aggregatesCommandsForMethod: commands };
    if (entity && crudMethod) return { templateFile: 'entities-crud-methodBody', entity: entity, crudMethod: crudMethod };
    if (entity) return { templateFile: 'entities-methodBody', entity: entity };
    return { templateFile: 'entities-methodBody' };
  }
  return { templateFile: 'aggregates-commands-methodBody', aggregatesCommandsForMethod: commands };
}

// --- Events

function _event(model, name) { return (model.events || {})[name]; }

function aggregateEvents(aggregate, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) aggregate = this;
  const model = _model(options);
  return Array.from(zdl.aggregateEvents(aggregate)).map(name => _event(model, name));
}

function methodEvents(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this;
  const model = _model(options);
  return zdl.methodEvents(method).map(name => _event(model, name));
}

function domainEventsWithAsyncapiAnnotation(model) { if (_onlyOptions(arguments)) model = this;
  const names = new Set();
  Object.values(model.aggregates || {}).forEach(a =>
    Object.values(a.commands || {}).forEach(c => _list(c.withEvents).forEach(e => _list(e).forEach(n => names.add(n)))));
  return Array.from(names).map(n => _event(model, n)).filter(e => e && e.options && e.options.asyncapi);
}

function _extraMappingsFromEventFields(event, model, result) {
  Object.values(event.fields || {}).filter(f => f.isComplexType === true).forEach(field => {
    const target = _byName(model, field.type);
    if (target && !(target.options && target.options.skip)) {
      result[field.type + '-' + field.type] = { event: target, entity: target, isAsyncApi: true };
    }
  });
}

/** Distinct (event, entity|method) pairs for the events mapper. */
function listOfPairEventEntity(model, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) model = this;
  const result = {};
  zdl.methodsWithEvents(model).forEach(method => {
    const entity = methodEntity(method, options);
    methodEvents(method, options).forEach(event => {
      const isAsyncApi = !!(event.options && event.options.asyncapi);
      if (!entity) {
        result[event.name + '-method-' + java.methodParametersCallSignature(method, model)] = { event: event, method: method, isAsyncApi: isAsyncApi };
      } else {
        result[event.name + '-' + entity.name] = { event: event, entity: entity, isAsyncApi: isAsyncApi };
        if (isAsyncApi) _extraMappingsFromEventFields(event, model, result);
      }
    });
  });
  return Object.values(_javaHashOrder(result));
}

/** `{{includeEmitEventsImplementation service}}`; without params (`when:`), the option alone. */
function includeEmitEventsImplementation(service, options) {
  if (options === undefined) { options = service; service = null; }
  const enabled = options.data.root.includeEmitEventsImplementation !== false;
  if (!service) return enabled;
  return enabled && Object.values(service.methods || {}).some(m => _list(m.withEvents).length > 0);
}

function operationNameForEvent(eventName) { if (_onlyOptions(arguments)) eventName = this; return 'on' + naming.asJavaTypeName(eventName); }

function eventsProducerInterface(serviceName) { if (_onlyOptions(arguments)) serviceName = this; return serviceName.replace(/(Service|UseCases)/g, '') + 'EventsProducer'; }

function eventsProducerInstance(serviceName) { if (_onlyOptions(arguments)) serviceName = this; return naming.asInstanceName(eventsProducerInterface(serviceName)); }

// --- Lifecycle (model only; the LifecycleSupport ones wait for the SDK)

function singleTransitionTo(method) { if (_onlyOptions(arguments)) method = this;
  const to = method.transition && method.transition.to;
  if (Array.isArray(to)) return to.length === 1 ? to[0] : null;
  return to === undefined ? null : to;
}

function transitionTargets(method) { if (_onlyOptions(arguments)) method = this;
  const to = method.transition && method.transition.to;
  if (Array.isArray(to)) return to.join(', ');
  return to === undefined || to === null ? '' : String(to);
}

function transitionNaturalIdExpression(entity) { if (_onlyOptions(arguments)) entity = this;
  if (!entity) return 'null';
  const fields = zdl.naturalIdFields(entity) || [];
  if (fields.length === 0) return 'null';
  return fields.map(f => '"' + f.name + '=" + entity.get' + naming.asJavaTypeName(f.name) + '()').join(' + ", " + ');
}

// --- Rules

function _optionValues(method, name) {
  const names = [];
  const collect = v => Array.isArray(v) ? v.forEach(collect) : (typeof v === 'string' && v.trim() ? names.push(v) : null);
  (method.optionsList || []).filter(o => o.name === name).forEach(o => collect(o.value));
  return names;
}

/** Rules of a method: @rules(...) then deprecated @policy(...), looked up in $.rules then $.policies. */
function methodPolicies(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this;
  const model = _model(options);
  const sources = [model.rules || {}, model.policies || {}];
  const resolved = [];
  const add = rule => { if (resolved.indexOf(rule) < 0) resolved.push(rule); };
  Array.from(new Set(_optionValues(method, 'rules').concat(_optionValues(method, 'policy')))).forEach(name => {
    const exact = sources.map(s => s[name]).find(r => r && typeof r === 'object');
    if (exact) return add(exact);
    sources.forEach(s => Object.values(s).filter(r => r && r.name === name).forEach(add));
  });
  return resolved;
}

// --- Class shape and validation

function addExtends(entity, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) entity = this;
  const superClass = entity && entity.options && entity.options['extends'];
  return superClass ? 'extends ' + superClass + _hash(options, 'suffix', '') : '';
}

function abstractClass(entity) { if (_onlyOptions(arguments)) entity = this; return entity && entity.options && entity.options['abstract'] ? ' abstract ' : ''; }

function _validation(field, name) {
  const v = field.validations && field.validations[name];
  return v ? v.value : undefined;
}

/** Bean Validation annotations of a field (JPA: no @Indexed). */
function fieldValidationAnnotations(field) { if (_onlyOptions(arguments)) field = this;
  const annotations = [];
  const required = _validation(field, 'required'), min = _validation(field, 'min'), max = _validation(field, 'max');
  const minlength = _validation(field, 'minlength'), maxlength = _validation(field, 'maxlength'), pattern = _validation(field, 'pattern');
  if (required !== undefined && required !== null) annotations.push('@NotNull');
  if (min !== undefined && min !== null) annotations.push('@Min(' + min + ')');
  if (max !== undefined && max !== null) annotations.push('@Max(' + max + ')');
  if (minlength != null && maxlength != null) annotations.push('@Size(min = ' + minlength + ', max = ' + maxlength + ')');
  else if (maxlength != null) annotations.push('@Size(max = ' + maxlength + ')');
  else if (minlength != null) annotations.push('@Size(min = ' + minlength + ')');
  if (pattern != null) annotations.push('@Pattern(regexp = "' + String(pattern).split('\\').join('') + '")');
  return annotations.join(' ');
}

// --- Lifecycle (port of the SDK LifecycleSupport)

function _transition(method) { return method && method.transition ? method.transition : {}; }
function _hasFrom(method) { const from = _transition(method).from; return from !== undefined && from !== null; }

function aggregateRootEntity(aggregate, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) aggregate = this;
  return aggregate ? _byName(_model(options), aggregate.aggregateRoot) || null : null;
}

function lifecycleFieldType(aggregate, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) aggregate = this;
  if (!aggregate || !aggregate.lifecycle) return null;
  const root = aggregateRootEntity(aggregate, options);
  const field = root && root.fields && root.fields[aggregate.lifecycle.field];
  return field ? field.type : null;
}

function hasLifecycle(aggregate, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) aggregate = this; return lifecycleFieldType(aggregate, options) !== null; }

function hasStateTransitions(aggregate) { if (_onlyOptions(arguments)) aggregate = this;
  return !!aggregate && Object.values(aggregate.commands || {}).some(c => _hasFrom(c) || _transition(c).to != null);
}

function transitionMethodName(method) { if (_onlyOptions(arguments)) method = this; return 'ensureCan' + naming.asJavaTypeName(method.name); }

function aggregateTransitionsClassName(aggregate) { if (_onlyOptions(arguments)) aggregate = this; return naming.asJavaTypeName(aggregate.aggregateRoot) + 'AggregateTransitions'; }

function aggregateTransitionMethods(aggregate, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) aggregate = this;
  if (!aggregate || !hasLifecycle(aggregate, options)) return [];
  return Object.values(aggregate.commands || {}).filter(_hasFrom);
}

function hasAggregateTransitionMethods(aggregate, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) aggregate = this; return aggregateTransitionMethods(aggregate, options).length > 0; }

function _fromStates(method, fieldType) {
  return _list(_transition(method).from).map(state => fieldType + '.' + state).join(', ');
}

function commandFromStatesSignature(command, aggregate, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) command = this;
  return _list(_transition(command).from).length ? _fromStates(command, lifecycleFieldType(aggregate, options)) : '';
}

/** Any value: templates call it inside `and`, also for methods without an entity. */
function hasEntityLifecycle(entity) { if (_onlyOptions(arguments)) entity = this; return !!(entity && typeof entity === 'object' && entity.lifecycle); }

function entityLifecycleFieldType(entity) { if (_onlyOptions(arguments)) entity = this;
  if (!entity || !entity.lifecycle) return '';
  const field = entity.fields && entity.fields[entity.lifecycle.field];
  return field ? field.type : null;
}

function entityCommandFromStatesSignature(method, entity) { if (_onlyOptions(arguments)) method = this;
  return _list(_transition(method).from).length ? _fromStates(method, entityLifecycleFieldType(entity)) : '';
}

function entityServiceTransitionsClassName(entity) { if (_onlyOptions(arguments)) entity = this; return naming.asJavaTypeName(entity.name) + 'Transitions'; }

function entityServiceTransitionMethods(entity, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) entity = this;
  if (!hasEntityLifecycle(entity)) return [];
  const byName = {};
  Object.values(_model(options).services || {}).forEach(service =>
    Object.values(service.methods || {}).forEach(method => {
      if (method.entity === entity.name && _hasFrom(method) && !byName[method.name]) byName[method.name] = method;
    }));
  return Object.values(byName);
}

function hasEntityServiceTransitionMethods(entity, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) entity = this; return entityServiceTransitionMethods(entity, options).length > 0; }

function serviceHasEntityStateTransitions(service) { if (_onlyOptions(arguments)) service = this;
  return Object.values(service.methods || {}).some(m => _hasFrom(m) || _transition(m).to != null);
}

// --- Event planning (port of the SDK ServiceEventPlanner)

function _serviceEvents(service, options) {
  const model = _model(options);
  const methods = service ? Object.values(service.methods || {}) : zdl.methodsWithEvents(model);
  const names = new Set();
  methods.forEach(m => zdl.methodEvents(m).forEach(n => names.add(n)));
  return Object.values(model.events || {}).filter(e => names.has(e.name));
}

function needsEventsProducer(service, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) service = this;
  return _serviceEvents(service, options).some(e => e.options && e.options.asyncapi != null);
}

function needsEventBus(service, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) service = this;
  return _serviceEvents(service, options).some(e => !(e.options && e.options.asyncapi != null));
}

function includeDomainEvents(service, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) service = this;
  const model = _model(options);
  const aggregateEvents = Object.values(model.aggregates || {}).some(a =>
    Object.values(a.commands || {}).some(c => _list(c.withEvents).length > 0));
  return aggregateEvents || needsEventBus(service, options);
}

/** Per event of a service method: eventName, eventClassName, instanceName, producerMethod, producedByAggregate, isAsyncApi, multipleProducers. */
function serviceMethodEventPublications(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this;
  const model = _model(options);
  const eventNames = zdl.methodEvents(method);
  if (eventNames.length === 0) return [];
  const commandEvents = zdl.findAggregateCommandsForMethod(method, model)
    .filter(c => c.command).map(c => zdl.methodEvents(c.command));
  return eventNames.map(name => {
    const event = _event(model, name);
    const producers = commandEvents.filter(events => events.indexOf(name) >= 0).length;
    return {
      eventName: name,
      eventClassName: event ? event.className : name,
      instanceName: naming.asInstanceName(name),
      producerMethod: 'on' + naming.asJavaTypeName(name),
      producedByAggregate: producers > 0,
      isAsyncApi: !!(event && event.options && event.options.asyncapi != null),
      multipleProducers: producers > 1,
    };
  });
}

// --- Mappers (port of the SDK MapperSupport)

function serviceParameterEntityPairs(service, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) service = this;
  const model = _model(options), suffix = options.data.root.inputDTOSuffix || '', result = {}, jarKeys = {};
  Object.values(service.methods || {}).forEach(method => {
    const input = _byName(model, method.parameter), entity = (model.entities || {})[method.entity];
    if (!entity) return;
    if (method.options && method.options.patch != null) {
      result['java.util.Map-' + entity.className] = { input: { className: 'Map' }, entity: entity, method: method };
    } else if (input) {
      const key = input.className + (input.type === 'inputs' ? suffix : '') + '-' + entity.className;
      result[key] = { input: input, entity: entity, method: method };
      if (input.type === 'inputs' && !options.data.root.inputDTOSuffix) jarKeys[key] = input.className + 'null-' + entity.className;
    }
  });
  // ordered as the jar's HashMap, whose keys read `<Input>null-<Entity>` (inputDTOSuffix null concatenated)
  return _javaHashOrder(result, key => jarKeys[key] || key);
}

function serviceEntityReturnTypePairs(service, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) service = this;
  const model = _model(options), result = {};
  Object.values(service.methods || {}).forEach(method => {
    const entity = (model.entities || {})[method.entity], output = _byName(model, method.returnType);
    if (!entity || !output || entity.name === output.name) return;
    result[entity.className + '-' + output.className] = {
      entity: entity, output: output, method: method,
      isArray: method.returnTypeIsArray === true, isOptional: method.returnTypeIsOptional === true,
      isPaginated: !!(method.options && method.options.paginated),
    };
  });
  return _javaHashOrder(result);
}

/** Return expression of a method: the entity variable, or the service mapper call that converts it. */
function wrapWithMapper(entity, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) entity = this;
  const method = options.hash.method || this.method;  // templates pass method=method: JS cannot read outer scopes
  const returnType = methodReturnEntity(method, options);
  if (!returnType) return '';
  const instanceName = method.returnTypeIsArray ? entity.instanceNamePlural : entity.instanceName;
  if (entity.name === returnType.name) return instanceName;
  const mapper = naming.asInstanceName(method.serviceName) + 'Mapper.as' + returnType.className;
  if (method.returnTypeIsArray) return mapper + (method.options && method.options.paginated ? 'Page(' : 'List(') + instanceName + ')';
  return mapper + '(' + instanceName + ')';
}

// --- Misc

function serviceAggregates(service, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) service = this;
  const model = _model(options);
  return _list(service.aggregates).map(name => _byName(model, name) || {}).filter(a => a.type === 'aggregates');
}

function commandResultTypeName(command) { if (_onlyOptions(arguments)) command = this; return naming.asJavaTypeName(command.name) + 'Result'; }

function idParamsCallSignature(method, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) method = this;
  const entity = method.naturalId ? _byName(_model(options), method.entity) : null;
  return entity ? zdl.naturalIdFields(entity).map(f => f.name).join(', ') : 'id';
}

/** @deprecated kept for the templates that still call it. */
function isCrudMethod(prefix, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) prefix = this;
  const entity = options.hash.entity, method = options.hash.method;
  const suffix = String(method.returnTypeIsArray) === 'true' ? entity.classNamePlural : entity.name;
  return method.name === prefix + suffix;  // the SDK also sets method.isCrudMethod; the model is read-only here and no template reads it
}

function validationPatternJava(pattern) { if (_onlyOptions(arguments)) pattern = this; return String(pattern).split('\\').join(''); }  // the SDK's second replace is a no-op

function fieldPersistenceAnnotations() { return ''; }  // mongodb only; JPA has none

function inputFieldInitializer(inputType, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) inputType = this; return java.inputFieldInitializer(inputType, _model(options)); }

function _hasEntityOption(entity, names) {
  const options = (entity && entity.options) || {};
  return names.some(n => options[n] !== undefined && options[n] !== null && options[n] !== false);
}

function skipEntityRepository(entity) { if (_onlyOptions(arguments)) entity = this; return _hasEntityOption(entity, ['persistence']); }

function skipEntityId(entity) { if (_onlyOptions(arguments)) entity = this; return _hasEntityOption(entity, ['embedded', 'vo', 'input', 'abstract']); }

// --- JPA (port of the SDK BackendApplicationDefaultJpaHelpers)

function addRelationshipById(relationship, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) relationship = this;
  if (!options.data.root.addRelationshipsById) return false;
  const entities = _model(options).entities || {};
  const isAggregate = name => !!(entities[name] && entities[name].options && entities[name].options.aggregate);
  const type = relationship.type;
  return ((type === 'OneToOne' && !relationship.isMapsIdParent) || type === 'ManyToOne')
    && !!relationship.ownerSide && isAggregate(relationship.entityName) && isAggregate(relationship.otherEntityName);
}

function _ownedRelationships(entity, type) {
  return _values(entity.relationships).filter(r => String(r.type).endsWith(type) && !!r.ownerSide && !!r.otherEntityFieldName);
}

function findOwnedOneToManyRelationships(entity) { if (_onlyOptions(arguments)) entity = this; return _ownedRelationships(entity, 'OneToMany'); }

function findOwnedOneToAnyRelationships(entity) { if (_onlyOptions(arguments)) entity = this;
  const oneToMany = _ownedRelationships(entity, 'OneToMany');
  return _ownedRelationships(entity, 'OneToOne').filter(r => oneToMany.indexOf(r) < 0);
}
