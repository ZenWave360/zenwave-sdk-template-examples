// Quarkus overrides (port of BackendApplicationQuarkusHelpers). Listed after backend.js: same names win.
// Panache paging (page, size) instead of Pageable; List/plain types instead of Page/Optional.

function _naturalIdEntity(method, options) {
  return method.naturalId ? (options.data.root.zdl.allEntitiesAndEnums || {})[method.entity] : null;
}

function findById(method, options) { options = backendOptions(arguments, options); if (backendOnlyOptions(arguments)) method = this;
  const entity = _naturalIdEntity(method, options);
  return entity ? helpers.java.naturalIdsRepoMethodCallSignature(entity) : 'findById(id)';
}

/** Finder call that yields the entity or null: natural-id finders return Optional. */
function entityOrNull(method, options) { options = backendOptions(arguments, options); if (backendOnlyOptions(arguments)) method = this;
  const call = findById(method, options);
  return method.naturalId ? call + '.orElse(null)' : call;
}

/** Java expression of the id values, for concatenation after a message string. */
function idForStringInterpolation(method, options) { options = backendOptions(arguments, options); if (backendOnlyOptions(arguments)) method = this;
  const entity = _naturalIdEntity(method, options);
  if (!entity) return 'id';
  return helpers.java.naturalIdsRepoMethodCallSignature(entity).replace(/findBy[^(]*\(([^)]*)\)/, '$1').split(', ').join(' + ", " + ');
}

function methodParametersSignature() {
  const [artifactType, method, options] = backendArtifactArgs.call(this, Array.from(arguments));
  return helpers.java.methodParametersSignature(backendIdJavaType(options), method, options.data.root.zdl, artifactType)
    .replace('Pageable pageable', 'int page, int size');
}

function nullableMethodParametersSignature() { return methodParametersSignature.apply(this, arguments); }

function methodParametersCallSignature(method, options) { options = backendOptions(arguments, options); if (backendOnlyOptions(arguments)) method = this;
  return helpers.java.methodParametersCallSignature(method, options.data.root.zdl).replace('pageable', 'page, size');
}

function returnType() {
  const [artifactType, method] = backendArtifactArgs.call(this, Array.from(arguments));
  return helpers.java.methodReturnType(method, artifactType)
    .replace(/Page<([^>]+)>/g, 'List<$1>')
    .replace(/\bOptional<(.+)>/g, '$1');
}

function mapperInputAnnotations(inputType, options) { options = backendOptions(arguments, options); if (backendOnlyOptions(arguments)) inputType = this;
  return helpers.java.mapperInputAnnotations(inputType, options.data.root.zdl)
    .map(a => '@Mapping(source = "' + a.source + '", target = "' + a.target + '")').join('\n');
}

function isRequired(field) { if (backendOnlyOptions(arguments)) field = this;
  return !!(field.validations && field.validations.required) && !field.isArray;
}

function _idInitialization(idJavaType) {
  return { Long: '1L', Integer: '1', String: '"1"' }[idJavaType] || '';
}

function idFieldInitialization(method, options) { options = backendOptions(arguments, options); if (backendOnlyOptions(arguments)) method = this;
  const entity = _naturalIdEntity(method, options);
  if (entity) {
    return helpers.zdl.naturalIdFields(entity).map(f => f.type + ' ' + f.name + ' = ' + helpers.java.populateField(f) + ';').join('\n');
  }
  const idJavaType = backendIdJavaType(options);
  return idJavaType + ' id = ' + _idInitialization(idJavaType) + ';';
}

// --- Conditions for manifest `when:` (were the skip* lambdas of BackendApplicationQuarkusTemplates)

/** Aggregate root with a repository: `@aggregate`, `@lifecycle` or root of an `aggregate` declaration, and not `@persistence`. */
function hasRepository(entity, options) { options = backendOptions(arguments, options); if (backendOnlyOptions(arguments)) entity = this;
  const o = (entity && entity.options) || {};
  if (o.persistence) return false;
  return !!(o.aggregate || o.lifecycle || helpers.zdl.isAggregateRoot(entity.name, options.data.root.zdl));
}

/** Same roots, for test data (`1.json`): embedded entities excluded instead of `@persistence` ones. */
function hasTestData(entity, options) { options = backendOptions(arguments, options); if (backendOnlyOptions(arguments)) entity = this;
  const o = (entity && entity.options) || {};
  if (o.embedded) return false;
  return !!(o.aggregate || o.lifecycle || helpers.zdl.isAggregateRoot(entity.name, options.data.root.zdl));
}

/** The aggregate (or its root entity) has a lifecycle and some command declares `transition.from`. */
function hasAggregateTransitions(aggregate, options) { options = backendOptions(arguments, options); if (backendOnlyOptions(arguments)) aggregate = this;
  if (!aggregate) return false;
  const root = (options.data.root.zdl.allEntitiesAndEnums || {})[aggregate.aggregateRoot];
  if (!aggregate.lifecycle && !(root && root.lifecycle)) return false;
  return Object.values(aggregate.commands || {}).some(c => c.transition && c.transition.from != null);
}
