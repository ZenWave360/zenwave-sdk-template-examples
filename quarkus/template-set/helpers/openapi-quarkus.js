// Port of OpenAPIControllersQuarkusHelpers and QuarkusHttpTestHelpers (JAX-RS resources and HTTP tests).
// Options read from the model: openApiModelNamePrefix, openApiModelNameSuffix, openapi (parsed document).
// zdl.methodParameters(operation, prefix, suffix) returns [type, name] pairs (shape to confirm with the SDK).

function _prefix(options) { return options.data.root.openApiModelNamePrefix || ''; }
function _suffix(options) { return options.data.root.openApiModelNameSuffix || ''; }
function _patchMapType(type) { return type === undefined || type === null ? '' : String(type).replace('Map', 'PatchMap'); }
function _pairType(pair) { return Array.isArray(pair) ? pair[0] : pair.left; }
function _pairName(pair) { return Array.isArray(pair) ? pair[1] : pair.right; }
function _params(operation, options) { return zdl.methodParameters(operation, _prefix(options), _suffix(options)); }

function jaxrsMethodParameters(operation, options) {
  const raw = {};
  (operation.parameters || []).forEach(p => { raw[p.name] = p; });
  return _params(operation, options).map(pair => {
    const type = _patchMapType(_pairType(pair)), name = _pairName(pair), param = raw[name];
    if (!param) return '@Valid ' + type + ' ' + name;
    const annotations = [];
    const kind = { path: 'PathParam', header: 'HeaderParam', query: 'QueryParam' }[param['in']];
    if (kind) annotations.push('@' + kind + '("' + name + '")');
    const defaultValue = param.schema && param.schema['default'];
    if (defaultValue !== undefined && defaultValue !== null) annotations.push('@DefaultValue("' + defaultValue + '")');
    return (annotations.length ? annotations.join(' ') + ' ' : '') + type + ' ' + name;
  }).join(', ');
}

function returnsResponse(serviceOperation) {
  return serviceOperation.returnTypeIsOptional === true
    || serviceOperation.isBinaryDownload === true
    || String(serviceOperation.statusCode) !== '200'
    || serviceOperation.responseSchemaName === undefined || serviceOperation.responseSchemaName === null;
}

function jaxrsReturnType(serviceOperation) {
  return returnsResponse(serviceOperation) ? 'Response' : _patchMapType(String(serviceOperation.responseEntityExpression));
}

function serviceCall(serviceOperation) {
  const call = serviceOperation.serviceMethodCall;
  return call ? call.replace('pageOf(page, limit, sort)', 'page, limit') : '';
}

function httpPath(operation) { return operation['x--path'] || '/'; }

function verbAnnotation(httpMethod) { return httpMethod && httpMethod.trim() ? '@' + httpMethod.toUpperCase() : ''; }

function methodParameters(operation, options) {
  return _params(operation, options).map(pair => _patchMapType(_pairType(pair)) + ' ' + _pairName(pair)).join(', ');
}

function _populateProperty(property, suffix) {
  const type = property.type, format = property.format, enums = property['enum'];
  if (enums && enums.length) {
    const other = property['x--schema-name'];
    return other ? other + suffix + '.' + String(enums[0]).toUpperCase() : 'null';
  }
  if (format === 'date') return 'java.time.LocalDate.now()';
  if (format === 'date-time') return 'java.time.Instant.now()';
  if (type === 'integer' && (!format || format === 'int32')) return '1';
  if (type === 'integer' && format === 'int64') return '1L';
  if (type === 'number') return 'java.math.BigDecimal.valueOf(0)';
  if (type === 'boolean') return 'true';
  if (type === 'array') return 'new java.util.ArrayList<>()';
  if (property['x--schema-name']) return 'new ' + property['x--schema-name'] + suffix + '()';
  return '"aaa"';
}

function _populateSetters(api, type, varName, prefix, suffix) {
  if (!suffix) return '';
  const schema = api && api.components && api.components.schemas && api.components.schemas[type.substring(prefix.length, type.length - suffix.length)];
  if (!schema) return '';
  const required = schema.required || [];
  return Object.entries(schema.properties || {})
    .filter(([name]) => required.indexOf(name) >= 0)
    .map(([name, property]) => varName + '.set' + name.charAt(0).toUpperCase() + name.slice(1) + '(' + _populateProperty(property, suffix) + ');')
    .join('\n');
}

function _instantiate(api, varName, type, prefix, suffix) {
  const t = _patchMapType(type);
  const simple = { Integer: '0', Long: '0L', String: '""', Boolean: 'false', Double: '0.0', Float: '0.0f' };
  if (simple[t] !== undefined) return t + ' ' + varName + ' = ' + simple[t] + ';';
  if (t === 'LocalDate') return 'java.time.LocalDate ' + varName + ' = java.time.LocalDate.now();';
  if (t.startsWith('List<')) return t + ' ' + varName + ' = new java.util.ArrayList<>();';
  if (t.startsWith('Set<')) return t + ' ' + varName + ' = new java.util.HashSet<>();';
  if (t === 'PatchMap' || t.startsWith('PatchMap<')) return t + ' ' + varName + ' = new PatchMap();';
  if (t.indexOf('MultipartFile') >= 0) return t + ' ' + varName + ' = null;';
  if (t.indexOf('byte[]') >= 0) return 'byte[] ' + varName + ' = new byte[0];';
  if (t.endsWith('DTO') || (suffix && t.endsWith(suffix))) {
    return t + ' ' + varName + ' = new ' + t + '();\n' + _populateSetters(api, type, varName, prefix, suffix);
  }
  return t + ' ' + varName + ' = null;';
}

function asMethodParametersInitializer(operation, options) {
  const api = options.data.root.openapi;
  return _params(operation, options)
    .map(pair => _instantiate(api, _pairName(pair), _pairType(pair), _prefix(options), _suffix(options)))
    .join('\n');
}

// --- HTTP tests (QuarkusHttpTestHelpers)

function newPropertyObject(property, options) {
  if (property.type === 'array') return 'new java.util.ArrayList<>()';
  if (property.type === 'object') return 'new ' + _prefix(options) + property['x--schema-name'] + _suffix(options) + '()';
  return 'null';
}

function asMethodParameterValues(operation, options) {
  if (operation && typeof operation === 'object') return _params(operation, options).map(_pairName).join(', ');
  return options.fn(operation);  // block form: not used by the Quarkus templates
}

function asDtoName(schemaName, options) {
  return schemaName === undefined || schemaName === null ? null : _prefix(options) + schemaName + _suffix(options);
}

function queryParams(operation) { return (operation.parameters || []).filter(p => p['in'] === 'query'); }

function pathParams(operation) { return (operation.parameters || []).filter(p => p['in'] === 'path'); }

// requestExample(schema): JSON example from a JSON schema (SDK JsonSchemaToJsonFaker). Not ported:
// needs an SDK library function (asked in ../../docs/sdk-request-java-utils.md).
