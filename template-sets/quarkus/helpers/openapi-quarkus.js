// Port of OpenAPIControllersQuarkusHelpers and QuarkusHttpTestHelpers (JAX-RS resources and HTTP tests).
// Options read from the model: openApiModelNamePrefix, openApiModelNameSuffix, openapi (parsed document).

function _prefix(options) { return options.data.root.openApiModelNamePrefix || ''; }
function _suffix(options) { return options.data.root.openApiModelNameSuffix || ''; }
function _patchMapType(type) { return type === undefined || type === null ? '' : String(type).replace('Map', 'PatchMap'); }
function _pairType(param) { return param.type; }
function _pairName(param) { return param.name; }
function _params(operation, options) { return zdl.httpMethodParameters(operation, _prefix(options), _suffix(options)); }

function jaxrsMethodParameters(operation, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) operation = this;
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

function returnsResponse(serviceOperation) { if (_onlyOptions(arguments)) serviceOperation = this;
  return serviceOperation.returnTypeIsOptional === true
    || serviceOperation.isBinaryDownload === true
    || serviceOperation.isBlobResponse === true || serviceOperation.isPrimitiveResponse === true // spec:dsl-kotlin/command-outcomes#co-r13
    || String(serviceOperation.statusCode) !== '200'
    || serviceOperation.responseSchemaName === undefined || serviceOperation.responseSchemaName === null;
}

function jaxrsReturnType(serviceOperation) { if (_onlyOptions(arguments)) serviceOperation = this;
  return returnsResponse(serviceOperation) ? 'Response' : _patchMapType(String(serviceOperation.responseEntityExpression));
}

function serviceCall(serviceOperation) { if (_onlyOptions(arguments)) serviceOperation = this;
  const call = serviceOperation.serviceMethodCall;
  return call ? call.replace('pageOf(page, limit, sort)', 'page, limit') : '';
}

function httpPath(operation) { if (_onlyOptions(arguments)) operation = this; return operation['x--path'] || '/'; }

function verbAnnotation(httpMethod) { if (_onlyOptions(arguments)) httpMethod = this; return httpMethod && httpMethod.trim() ? '@' + httpMethod.toUpperCase() : ''; }

function methodParameters(operation, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) operation = this;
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

function asMethodParametersInitializer(operation, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) operation = this;
  const api = options.data.root.openapi;
  return _params(operation, options)
    .map(pair => _instantiate(api, _pairName(pair), _pairType(pair), _prefix(options), _suffix(options)))
    .join('\n');
}

// --- HTTP tests (QuarkusHttpTestHelpers)

function newPropertyObject(property, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) property = this;
  if (property.type === 'array') return 'new java.util.ArrayList<>()';
  if (property.type === 'object') return 'new ' + _prefix(options) + property['x--schema-name'] + _suffix(options) + '()';
  return 'null';
}

function asMethodParameterValues(operation, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) operation = this;
  if (operation && typeof operation === 'object') return _params(operation, options).map(_pairName).join(', ');
  return options.fn(operation);  // block form: not used by the Quarkus templates
}

function asDtoName(schemaName, options) { options = _options(arguments, options); if (_onlyOptions(arguments)) schemaName = this;
  return schemaName === undefined || schemaName === null ? null : _prefix(options) + schemaName + _suffix(options);
}

function queryParams(operation) { if (_onlyOptions(arguments)) operation = this; return (operation.parameters || []).filter(p => p['in'] === 'query'); }

function pathParams(operation) { if (_onlyOptions(arguments)) operation = this; return (operation.parameters || []).filter(p => p['in'] === 'path'); }

// --- requestExample: JSON example of a schema (SDK JsonSchemaToJsonFaker, Jackson pretty printer)
// The SDK fills it with random faker data (and today's date); this port is deterministic, so snapshots repeat:
// `example` when present, first enum value, fixed dates, numbers 1 (or the minimum), booleans true,
// strings `<property>-aaa` (min/max length respected), one array item.

function _exampleValue(name, schema) {
  if (!schema || !schema.type) return null;
  switch (schema.type) {
    case 'string': return _exampleString(name, schema);
    case 'number': case 'integer': return schema.minimum != null ? Number(schema.minimum) : 1;
    case 'boolean': return true;
    case 'array': {
      const count = schema.minItems != null ? Number(schema.minItems) : 1;
      const items = [];
      for (let i = 0; i < Math.max(count, 1); i++) items.push(_exampleValue(name, schema.items));
      return items;
    }
    case 'object': return _exampleObject(name, schema);
    default: return null;
  }
}

function _exampleString(name, schema) {
  if (schema.example !== undefined) return String(schema.example);
  if (schema.format === 'date') return '2026-01-01';
  if (schema.format === 'date-time') return '2026-01-01T00:00:00+0000';
  if (schema['enum'] && schema['enum'].length) return String(schema['enum'][0]);
  if (name === 'sort') return 'id:asc';
  const min = schema['min-length'] != null ? Number(schema['min-length']) : 1;
  const max = schema['max-length'] != null ? Number(schema['max-length']) : min + 25;
  let result = name + '-aaa';
  while (result.length < min) result += ' aaa';
  return result.length > max ? result.substring(0, max) : result;
}

function _exampleObject(name, schema) {
  if (!schema.properties) return _exampleValue(name, schema);
  const example = {};
  Object.entries(schema.properties).forEach(([key, property]) => { example[key] = _exampleValue(key, property); });
  return example;
}

/** Jackson DefaultPrettyPrinter layout: `"key" : value`, 2 spaces, arrays `[ a, b ]`. */
function _jacksonJson(value, indent) {
  const pad = '  '.repeat(indent);
  if (value === null || value === undefined) return 'null';
  if (Array.isArray(value)) {
    if (value.length === 0) return '[ ]';
    return '[ ' + value.map(v => _jacksonJson(v, indent)).join(', ') + ' ]';
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 0) return '{ }';
    return '{\n' + keys.map(k => pad + '  ' + JSON.stringify(k) + ' : ' + _jacksonJson(value[k], indent + 1)).join(',\n') + '\n' + pad + '}';
  }
  return JSON.stringify(value);
}

function requestExample(schema) {
  if (_onlyOptions(arguments)) schema = this;
  return _jacksonJson(_exampleObject(null, schema || {}), 0);
}

// --- Controllers model (port of the SDK OpenAPIControllersGenerator.generate, per tag group)
// The openApiByService slot gives `operations` (OpenAPI operations with x--response, x--request-dto, x--httpVerb...).
// `{{#with (controllerModel operations)}}` renders the controller templates with the keys the generator computed:
// serviceName, serviceOperations, mapperRequestDtoEntity, mapperResponseDtoEntity, entitiesServices.

/** Controller class prefix: the normalized tag of the operations (the generator groups by tag), or "Default". */
function controllerName(operations) {
  if (_onlyOptions(arguments)) operations = this.operations;
  const first = (operations || [])[0] || {};
  return first['x--normalizedTagName'] || 'Default';
}

/** HTTP tests class prefix: `<Tag>Api`. */
function httpTestsName(operations) {
  if (_onlyOptions(arguments)) operations = this.operations;
  return naming.asJavaTypeName(controllerName(operations)) + 'Api';
}

function _paramsString(operation, options) {
  return _params(operation, options).map(p => p.type + ' ' + p.name).join(', ');
}

function _innerArrayDTO(schema) {
  const items = schema && (schema.items || (schema.properties && schema.properties.content && schema.properties.content.items));
  return items ? items['x--schema-name'] || null : null;
}

function _lastBodyParam(callSignature) {
  let reqBody = '';
  callSignature.split(', ').forEach(p => { if (p !== 'id' && p !== 'pageable') reqBody = p; });
  return reqBody;
}

function _reqBodyVariableName(method, model) {
  if (!method) return 'reqBody';
  const input = (model.inputs || {})[method.parameter];
  if (input && input.options && input.options.inline) {
    const signature = java.inputSignature(method.parameter, method, model);
    const callSignature = signature[signature.length - 1].split(' ')[1];
    return callSignature.replace(_lastBodyParam(callSignature), 'reqBody');
  }
  return 'reqBody';
}

function _serviceMethodCall(method, operation, model) {
  if (!method) return operation.operationId + '(input)';
  let call = java.methodParametersCallSignature(method, model);
  const paramId = method.paramId ? (zdl.pathParams(method)[0] || 'id') : null;
  if (operation['x--request-schema']) call = call.replace(_lastBodyParam(call), 'input');
  if (paramId) call = call.replace('id', paramId);
  call = call.replace(/^id, /, paramId + ', ');
  call = call.split('pageable').join('pageOf(page, limit, sort)');
  return method.name + '(' + call + ')';
}

// Port of ZDLCommandResultUtils.isBlobReturnType: a single Blob, AnyBlob or ImageBlob return (binary download).
function _isBlobReturnType(method) {
  return !!method && ['Blob', 'AnyBlob', 'ImageBlob'].indexOf(method.returnType) >= 0 && !method.returnTypeIsArray;
}

// Port of ZDLCommandResultUtils.errorHttpStatus: @post(errors: { VoidFailed: 409 }) on the method HTTP annotation, else 422.
function _errorHttpStatus(method, errorName) {
  const http = zdl.httpOption(method);
  const status = http && http.httpOptions && http.httpOptions.errors ? http.httpOptions.errors[errorName] : null;
  const n = parseInt(String(status === null || status === undefined ? '' : status).trim(), 10);
  return isNaN(n) ? 422 : n;
}

// spec:dsl-kotlin/command-outcomes#co-r15. Port of OpenAPIControllersGenerator.errorHandlers: distinct errors of the
// ZDL methods behind the operations, [{name, output, exceptionName, outputEntity, status}]; the first method sets the status.
function errorHandlers(operations, options) {
  options = _options(arguments, options);
  if (_onlyOptions(arguments)) operations = this.operations;
  const model = options.data.root.zdl, errors = {}, list = [];
  (operations || []).forEach(operation => {
    const method = zdl.findServiceMethod(operation.operationId, model);
    if (!method) return;
    zdl.methodErrors(method).forEach(error => {
      if (errors[error.name]) return;
      const e = { name: error.name, output: error.output, exceptionName: error.exceptionName,
        outputEntity: error.output ? (model.outputs || {})[error.name] || null : null, status: _errorHttpStatus(method, error.name) };
      errors[error.name] = e; list.push(e);
    });
  });
  return list;
}

function hasErrorHandlers(operations, options) {
  options = _options(arguments, options);
  if (_onlyOptions(arguments)) operations = this.operations;
  return errorHandlers(operations, options).length > 0;
}

function controllerModel(operations, options) {
  options = _options(arguments, options);
  if (_onlyOptions(arguments)) operations = this.operations;
  const root = options.data.root, model = root.zdl, prefix = _prefix(options), suffix = _suffix(options);
  const serviceOperations = [], requests = {}, responses = {}, services = [];
  (operations || []).forEach(operation => {
    const method = zdl.findServiceMethod(operation.operationId, model);
    if (method && services.indexOf(method.serviceName) < 0) services.push(method.serviceName);
    const httpVerb = operation['x--httpVerb'];
    const requestDto = operation['x--request-dto'] || null;
    const requestDtoName = requestDto ? prefix + requestDto + suffix : null;
    const inputType = method ? zdl.requestBodyType(method, model) : 'Entity';
    const response = operation['x--response'] || {};
    const responseSchemaName = response['x--response-dto'] || null;
    const responseEntityName = responseSchemaName ? prefix + responseSchemaName + suffix : null;
    let responseDtoName = responseEntityName;
    const outputType = method ? method.returnType : null;
    const isResponseArray = !!(method && method.returnTypeIsArray);
    const isResponsePaginated = !!(method && method.options && method.options.paginated);
    const isBinaryDownload = !!(method && method.options && method.options.filedownload != null);
    if (isResponseArray) {
      const inner = _innerArrayDTO(response['x--response-schema']);
      if (inner) responseDtoName = prefix + inner + suffix;
    }
    const methodParameters = _paramsString(operation, options);
    const names = methodParameters ? methodParameters.split(', ').map(p => p.split(' ')[1]) : [];
    const serviceMethodParameter = method ? java.methodMainParameter(method, model) : 'Entity';
    const status = response['x--statusCode'];
    // spec:dsl-kotlin/command-outcomes#co-r13: a standard field type is the response body as is, no mapper
    const isBlobResponse = _isBlobReturnType(method);
    const isPrimitiveResponse = !isBlobResponse && !!method && zdl.isPrimitiveReturnType(method, model);
    let responseEntityExpression;
    if (isBinaryDownload) responseEntityExpression = 'Resource';
    else if (isResponsePaginated) responseEntityExpression = responseEntityName;
    else if (isResponseArray) responseEntityExpression = 'List<' + responseDtoName + '>';
    else responseEntityExpression = responseEntityName || 'Void';
    serviceOperations.push({
      operationId: operation.operationId, operation: operation, httpMethod: httpVerb, serviceMethod: method,
      statusCode: status === 'default' ? '200' : status,
      requestBodySchema: requestDto, requestDtoName: requestDtoName,
      methodParameters: methodParameters,
      methodParameterInstances: names.join(', '),
      methodParameterPlaceholders: names.map(() => '{}').join(', '),
      reqBodyVariableName: _reqBodyVariableName(method, model),
      serviceMethodParameter: serviceMethodParameter,
      serviceMethodCall: _serviceMethodCall(method, operation, model),
      mappedInputVariable: 'input', inputType: inputType,
      responseSchemaName: responseSchemaName, responseDtoName: responseDtoName, responseEntityName: responseEntityName,
      responseEntityExpression: responseEntityExpression,
      methodReturnType: outputType, methodReturnTypeInstance: outputType ? naming.asInstanceName(outputType) : null,
      returnTypeIsOptional: !!(method && method.returnTypeIsOptional),
      isResponseArray: isResponseArray, isResponsePaginated: isResponsePaginated, isBinaryDownload: isBinaryDownload,
      isBlobResponse: isBlobResponse, isPrimitiveResponse: isPrimitiveResponse,
      isMultiPart: !!(operation.requestBody && operation.requestBody.content && operation.requestBody.content['multipart/form-data']),
    });
    if (httpVerb === 'patch') {
      // no mapper for Map input
    } else if (requestDto && inputType) {
      requests[requestDtoName + '_' + inputType] = { requestDto: requestDtoName, inputType: inputType, operation: operation };
    } else if (inputType && serviceMethodParameter && String(serviceMethodParameter).trim()) {
      requests[methodParameters + '_' + inputType] = { methodParameters: methodParameters, inputType: serviceMethodParameter, operation: operation };
    }
    if (responseSchemaName && outputType) {
      const entry = (array, paginated) => ({ responseDto: responseDtoName, responseEntityName: responseEntityName, outputType: outputType, isResponseArray: array, isResponsePaginated: paginated });
      responses[responseDtoName + '_' + outputType + '_' + isResponseArray + '_' + isResponsePaginated] = entry(isResponseArray, isResponsePaginated);
      if (isResponseArray || isResponsePaginated) responses[responseDtoName + '_' + outputType + '_false_false'] = entry(false, false);
    }
  });
  return {
    serviceName: controllerName(operations),
    serviceOperations: serviceOperations,
    mapperRequestDtoEntity: _javaHashOrder(requests),
    mapperResponseDtoEntity: _javaHashOrder(responses),
    entitiesServices: services,
  };
}

// --- HTTP tests model (port of the SDK SpringWebTestClientGenerator)

/** testsPackage / baseTestClassPackage options, else the generator defaults from the layout. */
function _testsPackages(root) {
  const layout = root.layout || {};
  const testsPackage = root.testsPackage || layout.adaptersWebPackage;
  const common = layout.adaptersWebCommonPackage;
  const base = root.baseTestClassPackage || (common && common.indexOf('{{') < 0 ? common : testsPackage);
  return { testsPackage: testsPackage, baseTestClassPackage: base };
}

/** `{{#with (httpTestsModel operations)}}`: serviceName (`<Tag>Api`), operations, operationId (single), packages. */
function httpTestsModel(operations, options) {
  options = _options(arguments, options);
  if (_onlyOptions(arguments)) operations = this.operations;
  const packages = _testsPackages(options.data.root);
  // a JS array: a list view that came in from Java (subexpression result) is not resolved when returned in an object
  const list = Array.from(operations || []);
  return {
    serviceName: list.length ? httpTestsName(list) : null,
    operations: list,
    operationId: list.length === 1 ? list[0].operationId : null,
    testsPackage: packages.testsPackage,
    baseTestClassPackage: packages.baseTestClassPackage,
  };
}

/** Operations of the business flow test, in `businessFlowOperationIds` order (comma separated option). */
function businessFlowOperations(options) {
  const root = _options(arguments, options).data.root;
  const all = root.operations || [];
  // the SDK splits comma separated option values into a list; a list view or its "[a, b]" string may arrive
  const value = root.businessFlowOperationIds;
  const raw = value && typeof value === 'object' ? Array.from(value).join(',') : String(value || '');
  const ids = raw.replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(s => s);
  if (ids.length === 0) return all;
  return ids.map(id => all.find(o => o.operationId === id)).filter(o => o);
}
