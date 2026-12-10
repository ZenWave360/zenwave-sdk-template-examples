// Port of the SDK BackendApplicationDefaultHelpers used by the Quarkus templates.
// Model logic is plain JS; Java signatures and model queries come from the SDK helper libraries
// (java.*, zdl.*, naming.*) listed before this file in the manifest. Helpers backed by the SDK
// plugin support classes (lifecycle, event planning, mappers, repository ids) are not here yet:
// see ../../docs/sdk-request-java-utils.md.

// --- private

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

function _list(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

// --- Java types and signatures (wrappers over the java library)

function javaType(field) { return java.javaType(field); }

function fieldType(field, options) {
  return java.fieldType(field, _hash(options, 'prefix', ''), _hash(options, 'suffix', ''));
}

function fieldTypeInitializer(field) { return java.fieldTypeInitializer(field); }

function relationshipFieldType(relationship, options) {
  return java.relationshipFieldType(relationship, _hash(options, 'prefix', ''), _hash(options, 'suffix', ''));
}

function relationshipFieldTypeInitializer(relationship) { return java.relationshipFieldTypeInitializer(relationship); }

function populateField(field) { return java.populateField(field); }

function methodParameterType(method, options) { return java.methodParameterType(method, _model(options)); }

function methodParametersSignature() {
  const [artifactType, method, options] = _artifactArgs.call(this, Array.from(arguments));
  return java.methodParametersSignature(artifactType, _idJavaType(options), method, _model(options));
}

function methodParametersCallSignature(method, options) {
  return java.methodParametersCallSignature(method, _model(options));
}

function returnType() {
  const [artifactType, method] = _artifactArgs.call(this, Array.from(arguments));
  return java.methodReturnType(artifactType, method);
}

function mapperInputSignature(inputType, options) { return java.mapperInputSignature(inputType, _model(options)); }

function mapperInputCallSignature(inputType, options) { return java.mapperInputCallSignature(inputType, _model(options)); }

function naturalIdsRepoMethodSignature(entity) { return java.naturalIdsRepoMethodSignature(entity); }

function naturalIdsRepoMethodCallSignature(entity) { return java.naturalIdsRepoMethodCallSignature(entity); }

function logMethodCall(method, options) {
  const parameters = methodParametersCallSignature(method, options);
  if (!parameters) return 'log.debug("Request ' + method.name + '");';
  const placeHolders = parameters.split(', ').map(() => '{}').join(' ');
  return 'log.debug("Request ' + method.name + ': ' + placeHolders + '", ' + parameters + ');';
}

// --- Model queries

function naturalIdFields(entity) { return zdl.naturalIdFields(entity); }

function methodEntity(method, options) { return zdl.methodEntity(method, _model(options)); }

function methodReturnEntity(method, options) { return _byName(_model(options), method.returnType) || null; }

function methodParameterFields(method, options) {
  const parameter = _byName(_model(options), method.parameter);
  return parameter && parameter.fields ? Object.values(parameter.fields) : [];
}

function findEntity(entityName, options) {
  const entity = _byName(_model(options), entityName);
  if (!entity) return null;
  if (entity.type === 'entities') return entity;
  if (entity.type === 'aggregates') return findEntity(entity.aggregateRoot, options);
  return null;
}

function findEntityAggregate(entityName, options) {
  const aggregate = Object.values(_model(options).aggregates || {}).find(a => a.aggregateRoot === entityName);
  return aggregate ? aggregate.name : null;
}

function isAggregate(entityName, options) {
  const entity = (_model(options).entities || {})[entityName];
  const options_ = (entity && entity.options) || {};
  return options_.aggregate === true || !!options_.lifecycle || findEntityAggregate(entityName, options) !== null;
}

function findAggregates(entities, options) {
  return _list(entities).filter(entity => isAggregate(entity.name, options));
}

function findAggregateInputs(aggregate) {
  return Array.from(new Set(Object.values(aggregate.commands || {}).map(c => c.parameter).filter(p => p)));
}

/** Which method-body partial renders a service method, and its model (aggregate commands, entity, crud method). */
function findAggregateCommandsForMethod(method, options) {
  const commands = zdl.findAggregateCommandsForMethod(_model(options), method);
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

function aggregateEvents(aggregate, options) {
  const model = _model(options);
  return Array.from(zdl.aggregateEvents(aggregate)).map(name => _event(model, name));
}

function methodEvents(method, options) {
  const model = _model(options);
  return zdl.methodEventsFlatList(method).map(name => _event(model, name));
}

function domainEventsWithAsyncapiAnnotation(model) {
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
function listOfPairEventEntity(model, options) {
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
  return Object.values(result);
}

function includeEmitEventsImplementation(service, options) {
  const enabled = options.data.root.includeEmitEventsImplementation !== false;
  if (!service) return enabled;
  return enabled && Object.values(service.methods || {}).some(m => _list(m.withEvents).length > 0);
}

function operationNameForEvent(eventName) { return 'on' + naming.asJavaTypeName(eventName); }

function eventsProducerInterface(serviceName) { return serviceName.replace(/(Service|UseCases)/g, '') + 'EventsProducer'; }

function eventsProducerInstance(serviceName) { return naming.asInstanceName(eventsProducerInterface(serviceName)); }

// --- Lifecycle (model only; the LifecycleSupport ones wait for the SDK)

function singleTransitionTo(method) {
  const to = method.transition && method.transition.to;
  if (Array.isArray(to)) return to.length === 1 ? to[0] : null;
  return to === undefined ? null : to;
}

function transitionTargets(method) {
  const to = method.transition && method.transition.to;
  if (Array.isArray(to)) return to.join(', ');
  return to === undefined || to === null ? '' : String(to);
}

function transitionNaturalIdExpression(entity) {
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
function methodPolicies(method, options) {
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

function addExtends(entity, options) {
  const superClass = entity && entity.options && entity.options['extends'];
  return superClass ? 'extends ' + superClass + _hash(options, 'suffix', '') : '';
}

function abstractClass(entity) { return entity && entity.options && entity.options['abstract'] ? ' abstract ' : ''; }

function _validation(field, name) {
  const v = field.validations && field.validations[name];
  return v ? v.value : undefined;
}

/** Bean Validation annotations of a field (JPA: no @Indexed). */
function fieldValidationAnnotations(field) {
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

function aggregateRootEntity(aggregate, options) {
  return aggregate ? _byName(_model(options), aggregate.aggregateRoot) || null : null;
}

function lifecycleFieldType(aggregate, options) {
  if (!aggregate || !aggregate.lifecycle) return null;
  const root = aggregateRootEntity(aggregate, options);
  const field = root && root.fields && root.fields[aggregate.lifecycle.field];
  return field ? field.type : null;
}

function hasLifecycle(aggregate, options) { return lifecycleFieldType(aggregate, options) !== null; }

function hasStateTransitions(aggregate) {
  return !!aggregate && Object.values(aggregate.commands || {}).some(c => _hasFrom(c) || _transition(c).to != null);
}

function transitionMethodName(method) { return 'ensureCan' + naming.asJavaTypeName(method.name); }

function aggregateTransitionsClassName(aggregate) { return naming.asJavaTypeName(aggregate.aggregateRoot) + 'AggregateTransitions'; }

function aggregateTransitionMethods(aggregate, options) {
  if (!aggregate || !hasLifecycle(aggregate, options)) return [];
  return Object.values(aggregate.commands || {}).filter(_hasFrom);
}

function hasAggregateTransitionMethods(aggregate, options) { return aggregateTransitionMethods(aggregate, options).length > 0; }

function _fromStates(method, fieldType) {
  return _list(_transition(method).from).map(state => fieldType + '.' + state).join(', ');
}

function commandFromStatesSignature(command, aggregate, options) {
  return _list(_transition(command).from).length ? _fromStates(command, lifecycleFieldType(aggregate, options)) : '';
}

/** Any value: templates call it inside `and`, also for methods without an entity. */
function hasEntityLifecycle(entity) { return !!(entity && typeof entity === 'object' && entity.lifecycle); }

function entityLifecycleFieldType(entity) {
  if (!entity || !entity.lifecycle) return '';
  const field = entity.fields && entity.fields[entity.lifecycle.field];
  return field ? field.type : null;
}

function entityCommandFromStatesSignature(method, entity) {
  return _list(_transition(method).from).length ? _fromStates(method, entityLifecycleFieldType(entity)) : '';
}

function entityServiceTransitionsClassName(entity) { return naming.asJavaTypeName(entity.name) + 'Transitions'; }

function entityServiceTransitionMethods(entity, options) {
  if (!hasEntityLifecycle(entity)) return [];
  const byName = {};
  Object.values(_model(options).services || {}).forEach(service =>
    Object.values(service.methods || {}).forEach(method => {
      if (method.entity === entity.name && _hasFrom(method) && !byName[method.name]) byName[method.name] = method;
    }));
  return Object.values(byName);
}

function hasEntityServiceTransitionMethods(entity, options) { return entityServiceTransitionMethods(entity, options).length > 0; }

function serviceHasEntityStateTransitions(service) {
  return Object.values(service.methods || {}).some(m => _hasFrom(m) || _transition(m).to != null);
}

// --- Event planning (port of the SDK ServiceEventPlanner)

function _serviceEvents(service, options) {
  const model = _model(options);
  const methods = service ? Object.values(service.methods || {}) : zdl.methodsWithEvents(model);
  const names = new Set();
  methods.forEach(m => zdl.methodEventsFlatList(m).forEach(n => names.add(n)));
  return Object.values(model.events || {}).filter(e => names.has(e.name));
}

function needsEventsProducer(service, options) {
  return _serviceEvents(service, options).some(e => e.options && e.options.asyncapi != null);
}

function needsEventBus(service, options) {
  return _serviceEvents(service, options).some(e => !(e.options && e.options.asyncapi != null));
}

function includeDomainEvents(service, options) {
  const model = _model(options);
  const aggregateEvents = Object.values(model.aggregates || {}).some(a =>
    Object.values(a.commands || {}).some(c => _list(c.withEvents).length > 0));
  return aggregateEvents || needsEventBus(service, options);
}

/** Per event of a service method: eventName, eventClassName, instanceName, producerMethod, producedByAggregate, isAsyncApi, multipleProducers. */
function serviceMethodEventPublications(method, options) {
  const model = _model(options);
  const eventNames = zdl.methodEventsFlatList(method);
  if (eventNames.length === 0) return [];
  const commandEvents = zdl.findAggregateCommandsForMethod(model, method)
    .filter(c => c.command).map(c => zdl.methodEventsFlatList(c.command));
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

function serviceParameterEntityPairs(service, options) {
  const model = _model(options), suffix = options.data.root.inputDTOSuffix || '', result = {};
  Object.values(service.methods || {}).forEach(method => {
    const input = _byName(model, method.parameter), entity = (model.entities || {})[method.entity];
    if (!entity) return;
    if (method.options && method.options.patch != null) {
      result['java.util.Map-' + entity.className] = { input: { className: 'Map' }, entity: entity, method: method };
    } else if (input) {
      result[input.className + (input.type === 'inputs' ? suffix : '') + '-' + entity.className] = { input: input, entity: entity, method: method };
    }
  });
  return result;
}

function serviceEntityReturnTypePairs(service, options) {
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
  return result;
}

/** Return expression of a method: the entity variable, or the service mapper call that converts it. */
function wrapWithMapper(entity, options) {
  const method = options.data.method || this.method || options.data.root.method;
  const returnType = methodReturnEntity(method, options);
  if (!returnType) return '';
  const instanceName = method.returnTypeIsArray ? entity.instanceNamePlural : entity.instanceName;
  if (entity.name === returnType.name) return instanceName;
  const mapper = naming.asInstanceName(method.serviceName) + 'Mapper.as' + returnType.className;
  if (method.returnTypeIsArray) return mapper + (method.options && method.options.paginated ? 'Page(' : 'List(') + instanceName + ')';
  return mapper + '(' + instanceName + ')';
}

// --- Misc

function serviceAggregates(service, options) {
  const model = _model(options);
  return _list(service.aggregates).map(name => _byName(model, name) || {}).filter(a => a.type === 'aggregates');
}

function commandResultTypeName(command) { return naming.asJavaTypeName(command.name) + 'Result'; }

function idParamsCallSignature(method, options) {
  const entity = method.naturalId ? _byName(_model(options), method.entity) : null;
  return entity ? zdl.naturalIdFields(entity).map(f => f.name).join(', ') : 'id';
}

/** @deprecated kept for the templates that still call it; marks the method as crud. */
function isCrudMethod(prefix, options) {
  const entity = options.hash.entity, method = options.hash.method;
  const suffix = String(method.returnTypeIsArray) === 'true' ? entity.classNamePlural : entity.name;
  const result = method.name === prefix + suffix;
  if (result) method.isCrudMethod = true;
  return result;
}

function validationPatternJava(pattern) { return String(pattern).split('\\').join(''); }  // the SDK's second replace is a no-op

function fieldPersistenceAnnotations() { return ''; }  // mongodb only; JPA has none

function inputFieldInitializer(inputType, options) { return java.inputFieldInitializer(inputType, _model(options)); }

function _hasEntityOption(entity, names) {
  const options = (entity && entity.options) || {};
  return names.some(n => options[n] !== undefined && options[n] !== null && options[n] !== false);
}

function skipEntityRepository(entity) { return _hasEntityOption(entity, ['persistence']); }

function skipEntityId(entity) { return _hasEntityOption(entity, ['embedded', 'vo', 'input', 'abstract']); }
