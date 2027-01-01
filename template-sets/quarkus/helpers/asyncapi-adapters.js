// Java flavour of the AsyncAPI consumer adapters (port of the SDK BackendApplicationAsyncApiAdaptersGenerator).
// ZdlProjectPlugin renders the language neutral AsyncApiAdaptersGenerator model: simple names, no packages, and the
// default classification (one ZDL method, one message). These helpers qualify the types as the backend generator
// does and apply its MapStruct policy (SDK gap 28). Used by the asyncApiAdapterByApi / ByChannel templates.

function _adapterApiConfig(root) {
  const api = Object.values((root.zdl && root.zdl.apis) || {}).find(a => a && a.name === root.apiName);
  return (api && api.config) || {};
}

function _adapterResolve(text, root) {
  return String(text).split('{{basePackage}}').join(root.basePackage || '').split('{{apiId}}').join(root.apiId || '');
}

function _qualify(pkg, name) { return !pkg ? name : pkg + '.' + name; }

function _consumerApiPackage(root) {
  const config = _adapterApiConfig(root);
  return _adapterResolve(config.consumerApiPackage || '{{basePackage}}.client.{{apiId}}.events.consumer', root);
}

function _adapterModelPackage(root) {
  const config = _adapterApiConfig(root);
  return _adapterResolve(config.modelPackage || '{{basePackage}}.client.{{apiId}}.events.dtos', root);
}

function _javaSourceType(type, root) {
  return !type || String(type).indexOf('.') >= 0 ? type : _qualify(_adapterModelPackage(root), type);
}

/** Consumer interface the adapter implements, qualified with the api consumerApiPackage. */
function adapterInterfaceType(options) {
  const root = backendOptions(arguments, options).data.root;
  return _qualify(_consumerApiPackage(root), root.consumerServiceInterfaceName);
}

/** ZDL service type, qualified with the inbound package. */
function adapterServiceType(serviceType, options) {
  options = backendOptions(arguments, options);
  return String(serviceType).indexOf('.') >= 0 ? serviceType : _qualify(options.data.root.layout.inboundPackage, serviceType);
}

/** Payload type of a message (`x--javaType` qualified with the api modelPackage). */
function adapterJavaType(message, options) {
  options = backendOptions(arguments, options);
  return _javaSourceType(message['x--javaType'], options.data.root);
}

/** Headers type nested in the consumer interface. */
function adapterHeadersType(message, options) {
  const root = backendOptions(arguments, options).data.root;
  const simple = message['x--javaTypeSimpleName'] || 'Object';
  return _qualify(_consumerApiPackage(root), root.consumerServiceInterfaceName + '.' + simple + 'Headers');
}

/** Mapper target (ZDL input) type, qualified with the inbound DTOs package. */
function adapterTargetType(targetType, options) {
  options = backendOptions(arguments, options);
  return String(targetType).indexOf('.') >= 0 ? targetType : _qualify(options.data.root.layout.inboundDtosPackage, targetType);
}

/** Mapper source type: the neutral schema name as a Java type of the api modelPackage. */
function adapterSourceType(sourceType, options) {
  options = backendOptions(arguments, options);
  return _javaSourceType(sourceType, options.data.root);
}

/**
 * Null when the adapter can call the service through a generated mapper, else the reason (CUSTOM_REQUIRED).
 * The neutral reason first, then the backend MapStruct policy: one bean parameter, a non inline input with fields,
 * an object payload with a Java type.
 */
function adapterCustomReason(operation, options) {
  options = backendOptions(arguments, options);
  if (backendOnlyOptions(arguments)) operation = this;
  const plan = operation.adapterPlan || {};
  if (!plan.generated) return plan.reason || 'not generated';
  const method = plan.zdlMethod || {};
  const parameterType = method.parameter;
  const oneBeanParameter = !method.paramId && !!parameterType && !(method.options && method.options.paginated) && !method.parameterIsArray;
  if (!oneBeanParameter) return 'the ZDL service method does not have exactly one supported parameter';
  const target = ((options.data.root.zdl || {}).inputs || {})[parameterType];
  const message = (operation.adapterMessages || [])[0] || {};
  const schema = message['x--adapterPayloadSchema'] || {};
  const safeSource = !!message['x--javaType'] && schema.type === 'object';
  const safeTarget = !!target && target.fields && typeof target.fields === 'object' && !(target.options && target.options.inline);
  if (!safeSource || !safeTarget) return 'the source and target types are not provably MapStruct-compatible beans';
  return null;
}
