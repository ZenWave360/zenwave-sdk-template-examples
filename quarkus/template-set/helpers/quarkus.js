// Quarkus overrides (port of BackendApplicationQuarkusHelpers). Listed after backend.js: same names win.
// Panache paging (page, size) instead of Pageable; List/plain types instead of Page/Optional.

function _naturalIdEntity(method, options) {
  return method.naturalId ? (options.data.root.zdl.allEntitiesAndEnums || {})[method.entity] : null;
}

function findById(method, options) {
  const entity = _naturalIdEntity(method, options);
  return entity ? java.naturalIdsRepoMethodCallSignature(entity) : 'findById(id)';
}

/** Finder call that yields the entity or null: natural-id finders return Optional. */
function entityOrNull(method, options) {
  const call = findById(method, options);
  return method.naturalId ? call + '.orElse(null)' : call;
}

/** Java expression of the id values, for concatenation after a message string. */
function idForStringInterpolation(method, options) {
  const entity = _naturalIdEntity(method, options);
  if (!entity) return 'id';
  return java.naturalIdsRepoMethodCallSignature(entity).replace(/findBy[^(]*\(([^)]*)\)/, '$1').split(', ').join(' + ", " + ');
}

function methodParametersSignature() {
  const [artifactType, method, options] = _artifactArgs.call(this, Array.from(arguments));
  return java.methodParametersSignature(artifactType, _idJavaType(options), method, options.data.root.zdl)
    .replace('Pageable pageable', 'int page, int size');
}

function nullableMethodParametersSignature() { return methodParametersSignature.apply(this, arguments); }

function methodParametersCallSignature(method, options) {
  return java.methodParametersCallSignature(method, options.data.root.zdl).replace('pageable', 'page, size');
}

function returnType() {
  const [artifactType, method] = _artifactArgs.call(this, Array.from(arguments));
  return java.methodReturnType(artifactType, method)
    .replace(/Page<([^>]+)>/g, 'List<$1>')
    .replace(/\bOptional<(.+)>/g, '$1');
}

function mapperInputAnnotations(inputType, options) {
  return java.mapperInputAnnotations(inputType, options.data.root.zdl)
    .map(a => '@Mapping(source = "' + a.source + '", target = "' + a.target + '")').join('\n');
}

function isRequired(field) {
  return !!(field.validations && field.validations.required) && !field.isArray;
}

function _idInitialization(idJavaType) {
  return { Long: '1L', Integer: '1', String: '"1"' }[idJavaType] || '';
}

function idFieldInitialization(method, options) {
  const entity = _naturalIdEntity(method, options);
  if (entity) {
    return zdl.naturalIdFields(entity).map(f => f.type + ' ' + f.name + ' = ' + java.populateField(f) + ';').join('\n');
  }
  const idJavaType = _idJavaType(options);
  return idJavaType + ' id = ' + _idInitialization(idJavaType) + ';';
}
