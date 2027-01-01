// The models that the templates read.
// Domain, from the ZDL: `aggregate(service, zdl)` and `domain(zdl)`.
// REST, from openapi.yml: `restApi(groupKind, groupName, openapi, zdl)`, one API for each group of operations.
//   The contract is the source; the ZDL only says which command an operation calls. A command without an operation is normal.
// Both, and the pages (web.js): `project(zdl)`. REST and pages are two inbound adapters, and a project can have only one of them.
// Everything the set does not support is refused here: a thrown error stops the generation before any file is written.

const _TYPES = {
  String: { blood: 'str', sql: 'TEXT', contract: 'string' },
  Integer: { blood: 'i32', sql: 'INTEGER', contract: 'i32' },
  Long: { blood: 'i64', sql: 'BIGINT', contract: 'i64' },
  Boolean: { blood: 'bool', sql: 'BOOLEAN', contract: 'bool' },
  BigDecimal: { blood: 'app.runtime.Decimal', sql: 'NUMERIC' },
  LocalDate: { blood: 'app.runtime.Date', sql: 'DATE' },
  Instant: { blood: 'app.runtime.Instant', sql: 'TIMESTAMPTZ' },
  UUID: { blood: 'app.runtime.Uuid', sql: 'UUID' },
};
const _NUMBERS = ['i32', 'i64', 'app.runtime.Decimal'];
const _VALIDATIONS = { required: null, unique: null, minlength: ['String'], maxlength: ['String'], pattern: ['String'], min: ['Integer', 'Long', 'BigDecimal'], max: ['Integer', 'Long', 'BigDecimal'] };
// Types of the Blood prelude, and names that the generated code gives to its own types.
const _TYPE_NAMES = ['Option', 'Result', 'Vec', 'Map', 'Set', 'Box', 'Self', 'Some', 'None', 'Ok', 'Err'];
const _ENTITY_OPTIONS = ['aggregate', 'auditing', 'service', 'lifecycle', 'embedded', 'json'];
const _FIELD_OPTIONS = ['naturalId', 'widget'];
const _METHOD_OPTIONS = ['paginated', 'operationId', 'get', 'post', 'put', 'patch', 'delete', 'transition', 'commitOn', 'success', 'failure', 'ui', 'listener', 'asyncapi'];
const _VERBS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
// Constraints of a request that nothing would check.
const _UNCHECKED = ['uniqueItems', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'enum', 'nullable', 'oneOf', 'anyOf'];
// Names that the generated code or the Blood language already use.
const _GENERATED_NAMES = ['id', 'version'];
const _LOCAL_NAMES = ['c', 'saved', 'found', 'input'];
const _BLOOD_WORDS = ['break', 'const', 'continue', 'else', 'ensures', 'enum', 'false', 'fn', 'for', 'if',
  'let', 'loop', 'match', 'move', 'mut', 'namespace', 'priv', 'recur', 'region', 'requires', 'return', 'self', 'struct', 'test', 'true', 'while'];
const _FOLDER_NAMES = ['unique', 'refusal', 'long_text', 'app', 'web', 'whatwg', 'html', 'runtime', 'testing', 'tests', 'docs', 'apis', 'main', 'migrations', 'http', 'sql', 'tx', 'events', 'event_publication', 'std', 'regex', 'yaml', 'verify'];
// SQL words that PostgreSQL does not accept as a table or column name without quotes.
const _SQL_RESERVED = ('all analyse analyze and any array as asc asymmetric authorization between binary both case cast check collate column '
  + 'constraint create cross current_date current_time current_timestamp current_user default deferrable desc distinct do else end except false '
  + 'fetch for foreign freeze from full grant group having ilike in initially inner intersect into is isnull join lateral leading left like limit '
  + 'localtime localtimestamp natural not notnull null offset on only or order outer overlaps placing primary references returning right select '
  + 'session_user similar some symmetric table tablesample then to trailing true union unique user using variadic verbose when where window with').split(' ');

/**
 * Where the code of a ZDL goes. A project of one ZDL has everything in `app`, and the tables without a schema.
 * The section module-blood writes this function again (module.js): there each ZDL has a namespace, a folder and a schema of its own.
 */
function zdlSpace(zdl) { return { module: '', namespace: 'app', folder: '', schema: '', testing: 'app.testing', testDatabase: '' }; }

function refuse(what, why) { throw new Error('blood-fullstack: ' + what + ': ' + why); }
function listOf(value) { return value === null || value === undefined ? [] : Array.from(value); }
function keysOf(value) { return value === null || value === undefined ? [] : Object.keys(value); }
function valuesOf(value) { return value === null || value === undefined ? [] : Object.values(value); }
function _firstLine(text) { return text ? String(text).trim().split('\n')[0].trim() : ''; }

/** The name of a field in the code: `region`, a word of Blood, is `region_`. Its column and its JSON name do not change. */
function bloodIdent(snake) { return _BLOOD_WORDS.concat(_LOCAL_NAMES).indexOf(snake) >= 0 ? snake + '_' : snake; }

/** `paymentMethod` is `payment_method`, in the code, in the database and in the names of files. */
function snakeName(name) { return helpers.naming.words(name).join('_').toLowerCase(); }

/** Whether a folder, which is also a namespace, cannot have this name. */
function isReservedName(name) { return _FOLDER_NAMES.concat(_BLOOD_WORDS).indexOf(name) >= 0; }

/** A table or column name inside a Blood `sql"..."` text. */
function sqlName(name) { return _SQL_RESERVED.indexOf(name) >= 0 ? '\\"' + name + '\\"' : name; }

/** `$$` is a dollar in a Blood text; a dollar before anything that cannot start an interpolation stays as it is. */
function bloodDollars(text) { return text.replace(/\$(?=[A-Za-z_{$(])/g, '$$$$'); }

// ---------------------------------------------------------------- fields of the ZDL

/** Value of a ZDL pattern: the ZDL writes backslashes twice, like the text of a program. */
function _patternValue(raw) { return raw.replace(/\\\\/g, '\\'); }

/** The checks of one value, of the ZDL or of the contract: `value` is a Blood expression of type `str`. */
function _checks(field, value) {
  const checks = [];
  if (_NUMBERS.indexOf(field.blood) >= 0) {
    const decimal = field.blood === 'app.runtime.Decimal';
    ['min', 'max'].forEach(function (k) {
      if (field[k] === '') return;
      if (!decimal && !/^-?\d+$/.test(field[k])) refuse(field.where, k + ' of a whole number must be a whole number: ' + field[k]);
      checks.push('app.runtime.' + k + (decimal ? '_decimal("' : '_value("') + field.name + '", ' + value + (field.blood === 'i32' ? '.to_i64()' : '') + ', ' + (decimal ? '"' + field[k] + '"' : field[k]) + ')?');
    });
    return checks;
  }
  if (field.blood !== 'str') return checks;
  checks.push('app.runtime.storable("' + field.name + '", ' + value + ')?');
  if (field.minlength) checks.push('app.runtime.min_length("' + field.name + '", ' + value + ', ' + field.minlength + ')?');
  if (field.maxlength) checks.push('app.runtime.max_length("' + field.name + '", ' + value + ', ' + field.maxlength + ')?');
  if (field.pattern) checks.push('app.runtime.pattern("' + field.name + '", ' + value + ', ' + field.patternConst + ')?');
  return checks;
}

/** The name that `rename_all: "camelCase"` gives to a field. */
function _camel(snake) { return snake.replace(/_+(\w)/g, function (all, c) { return c.toUpperCase(); }); }

/** A struct inside an aggregate: the type of a @json field, or the entity of a relationship (`child`: it has an `id`). */
function _nested(owner, namespace, scope, child) {
  const known = scope.nested.filter(function (x) { return x.name === owner.name; })[0];
  if (known) { if (known.child !== child) refuse(owner.name, 'it cannot be in a relationship and in a @json field'); return known; }
  if (owner.options && owner.options.aggregate) refuse(owner.name, 'an aggregate cannot be inside another one');
  const item = { name: owner.name, snake: snakeName(owner.name), type: namespace + '.' + owner.name, doc: (_firstLine(owner.comment) || owner.name).replace(/\.$/, ''), child: child, fields: [], patterns: [] };
  scope.nested.push(item);
  item.fields = _fields(owner, namespace, scope);
  item.patterns = item.fields.filter(function (f) { return f.pattern; });
  return item;
}

/** A field that is a struct, a list of them, or a list of texts. A list is never `Option`: one that is missing is empty. */
function _structured(where, field, target, namespace, scope, child, inEvent) {
  const many = !!field.isArray;
  if (!target && field.type !== 'String') refuse(where, 'arrays are only supported of String and of nested types');
  keysOf(field.options).forEach(function (o) { if (['json', 'eager', 'lazy'].indexOf(o) < 0) refuse(where, '@' + o + ' is not supported'); });
  const v = field.validations || {};
  keysOf(v).forEach(function (k) { if (['required'].concat(many ? ['minlength', 'maxlength'] : []).indexOf(k) < 0) refuse(where, 'validation ' + k + ' is not supported'); });
  const words = snakeName(field.name);
  const snake = bloodIdent(words);
  if (_GENERATED_NAMES.indexOf(snake) >= 0) refuse(where, 'the name is reserved in the generated code');
  // an event takes a type as the aggregate already has it, also the one of a relationship
  const same = inEvent && target ? scope.nested.filter(function (x) { return x.name === target.name; })[0] : null;
  const nested = same || (target ? _nested(target, namespace, scope, child) : null);
  const one = nested ? nested.type : 'str';
  const optional = !many && !v.required;
  const f = {
    name: field.name, snake: snake, pascal: helpers.naming.capitalize(field.name), where: where, structured: true, many: many, nested: nested, child: child,
    blood: many ? 'Vec<' + one + '>' : one, text: false, enumName: '', min: '', max: '', optional: optional, unique: false, naturalId: false, distinct: false,
    doc: _firstLine(field.comment || field.javadoc), minlength: 0, maxlength: 0, pattern: '', clone: '.clone()', owner: 'c',
    minItems: v.minlength ? Number(v.minlength.value) : 0, maxItems: v.maxlength ? Number(v.maxlength.value) : 0,
    column: sqlName(words), columnName: words, columnSql: sqlName(words).replace(/\\/g, ''), rowAttribute: '',
    jsonAttribute: _camel(snake) === field.name ? '' : '@std.Json(rename: "' + field.name + '") ',
    sqlType: 'JSONB' + (optional ? '' : ' NOT NULL'),
  };
  f.type = optional ? 'Option<' + f.blood + '>' : f.blood;
  f.defaultValue = many ? ' = []' : optional ? ' = .None' : '';
  const value = optional ? 'v' : 'c.' + snake;
  f.checks = many ? (f.minItems || f.maxItems ? ['app.runtime.items("' + f.name + '", ' + value + '.len(), ' + f.minItems + ', ' + (f.maxItems || 'std.u64.MAX') + ')?'] : [])
    .concat(nested ? 'for item in ' + value + ' { item.validate()? }' : 'for item in ' + value + ' { app.runtime.storable("' + f.name + '", item)? }') : [value + '.validate()?'];
  f.checksOnOneLine = f.checks.length === 1;
  return f;
}

/** The entities that an aggregate owns: `relationship OneToMany { Customer{addresses} to Address{customer} }`. */
function _children(entity, zdl, namespace, scope) {
  return listOf(entity.relationships).filter(function (r) { return r.ownerSide && r.isCollection; }).map(function (r) {
    const where = entity.name + '.' + r.fieldName;
    const owner = zdl.entities[r.otherEntityName];
    const f = _structured(where, { name: r.fieldName, type: owner.name, isArray: true, options: r.options, validations: r.validations, comment: r.comment }, owner, namespace, scope, true);
    const foreign = snakeName(entity.name) + '_id';
    const fields = f.nested.fields;
    fields.forEach(function (x) {
      if (x.structured) refuse(x.where, 'nested types are not supported inside a relationship');
      if (x.columnName === foreign) refuse(x.where, 'the relationship already adds this column');
    });
    const auditing = !!(owner.options && owner.options.auditing);
    f.table = zdlSpace(zdl).schema + sqlName(owner.tableName);
    f.tableSql = sqlName(owner.tableName).replace(/\\/g, '');
    f.auditing = auditing;
    f.foreign = foreign;
    f.saveFn = 'save_' + snakeName(r.fieldName);
    f.words = helpers.naming.humanize(r.fieldName, 'lower');
    f.columns = [foreign].concat(fields.map(function (x) { return x.column; })).join(', ');
    f.values = ['$owner'].concat(fields.map(function (x) { return '$' + x.snake; })).join(', ');
    f.assignments = (auditing ? ['last_modified_date = now()'] : []).concat(fields.map(function (x) { return x.column + ' = $' + x.snake; })).join(', ');
    f.select = "(SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.id" + fields.map(function (x) { return ", '" + x.name + "', x." + x.column; }).join('')
      + ") ORDER BY x.id), '[]')::text FROM " + f.table + ' x WHERE x.' + foreign + ' = ' + sqlName(entity.tableName) + '.id) AS ' + f.column;
    return f;
  });
}

function _field(owner, field, namespace, scope, inEvent) {
  const where = owner.name + '.' + field.name;
  const target = scope && !field.isEnum ? (scope.zdl.entities || {})[field.type] || (scope.zdl.inputs || {})[field.type] || (scope.zdl.outputs || {})[field.type] : null;
  if (scope && !field.isEnum && (target || field.isArray)) return _structured(where, field, target, namespace, scope, false, inEvent);
  const type = field.isEnum ? { blood: namespace + '.' + field.type, sql: 'TEXT' } : _TYPES[field.type];
  if (field.isArray) refuse(where, 'arrays are not supported');
  if (!type) refuse(where, 'type ' + field.type + ' is not supported (only ' + keysOf(_TYPES).join(', ') + ')');
  keysOf(field.options).forEach(function (o) { if (_FIELD_OPTIONS.indexOf(o) < 0) refuse(where, '@' + o + ' is not supported'); });
  keysOf(field.validations).forEach(function (v) {
    if (_VALIDATIONS[v] === undefined) refuse(where, 'validation ' + v + ' is not supported (only ' + keysOf(_VALIDATIONS).join(', ') + ')');
    if (_VALIDATIONS[v] && _VALIDATIONS[v].indexOf(field.type) < 0) refuse(where, 'validation ' + v + ' is only supported in ' + _VALIDATIONS[v].join(', ') + ' fields');
  });
  const validations = field.validations || {};
  const words = snakeName(field.name);
  const snake = bloodIdent(words);
  if (!inEvent && _GENERATED_NAMES.indexOf(snake) >= 0) refuse(where, 'the name is reserved in the generated code');
  const result = {
    name: field.name, snake: snake, pascal: helpers.naming.capitalize(field.name), where: where, source: field,
    blood: type.blood, text: type.blood === 'str', enumName: field.isEnum ? field.type : '',
    min: validations.min ? String(validations.min.value) : '', max: validations.max ? String(validations.max.value) : '',
    optional: !validations.required, unique: !!validations.unique, naturalId: !!(field.options && field.options.naturalId), 
    doc: _firstLine(field.javadoc),
    minlength: validations.minlength ? Number(validations.minlength.value) : 0,
    maxlength: validations.maxlength ? Number(validations.maxlength.value) : 0,
    pattern: validations.pattern ? _patternValue(validations.pattern.value) : '',
    patternConst: snakeName(owner.name).toUpperCase() + '_' + snake.toUpperCase(),
    column: sqlName(words), columnName: words, columnSql: sqlName(words).replace(/\\/g, ''),
    rowAttribute: snake === words ? '' : '@sql.Row(column: "' + words + '") ', jsonAttribute: _camel(snake) === field.name ? '' : '@std.Json(rename: "' + field.name + '") ',
  };
  result.type = result.optional ? 'Option<' + result.blood + '>' : result.blood;
  result.defaultValue = result.optional ? ' = .None' : '';
  result.patternText = bloodDollars(JSON.stringify(result.pattern));
  result.clone = result.text ? '.clone()' : '';
  result.sqlType = (result.maxlength ? 'VARCHAR(' + result.maxlength + ')' : type.sql) + (result.optional ? '' : ' NOT NULL') + (result.unique ? ' UNIQUE' : '');
  result.distinct = result.unique || result.naturalId;
  result.owner = 'c';
  result.checks = _checks(result, result.optional ? 'v' : 'c.' + snake);
  result.checksOnOneLine = result.checks.length === 1;
  return result;
}

function _fields(owner, namespace, scope, inEvent) { return valuesOf(owner.fields).map(function (f) { return _field(owner, f, namespace, scope, inEvent); }); }

/** The enums of the fields, once each. Every aggregate has its own copy: two aggregates do not share types. */
function _enums(fields, zdl, namespace) {
  const result = [];
  fields.forEach(function (f) {
    if (!f.enumName || result.some(function (e) { return e.name === f.enumName; })) return;
    if (_TYPE_NAMES.indexOf(f.enumName) >= 0) refuse('enum ' + f.enumName, 'the name is a type of Blood');
    const names = keysOf(zdl.enums[f.enumName].values);
    names.forEach(function (v) { if (!/^[A-Z][A-Za-z0-9_]*$/.test(v)) refuse('enum ' + f.enumName + '.' + v, 'a value must start with a capital letter'); });
    result.push({
      name: f.enumName, type: namespace + '.' + f.enumName, fn: snakeName(f.enumName), doc: _firstLine(zdl.enums[f.enumName].comment) || f.enumName, names: names,
      values: names.map(function (v) { return { name: v, label: helpers.naming.humanize(v.toLowerCase()) }; }),
    });
  });
  return result;
}

// ---------------------------------------------------------------- commands: the shape of the ZDL method gives its role

/** The `to` of a method: the one of its @transition or of its @success, or '' when there is none or several (the body picks one). */
function _target(method) {
  const to = method.transition ? method.transition.to : null;
  if (typeof to === 'string') return to;
  const success = listOf(method.outcomes).filter(function (o) { return o.kind === 'success' && typeof o.to === 'string'; })[0];
  return success ? success.to : '';
}

/** The value of `target` taken from the field of `from` (an input, if it is not given) with the same name, or null when their types do not allow it. */
function _assigned(target, source, from) {
  if (target.blood !== source.blood || source.optional && !target.optional) return null;
  const value = (from || 'input') + '.' + source.snake + source.clone;
  return target.optional && !source.optional ? '.Some(' + value + ')' : value;
}

/** True if the input or output has @skip: its struct is not generated, it is hand-written in the folder (the namespace) of the aggregate. */
function _isSkipped(owner) { return !!(owner.options && owner.options.skip); }

/** A struct of the ZDL that an aggregate uses, once: the input of a command, or the output of one of its errors. */
function _struct(list, owner, model) {
  const namespace = model.namespace;
  const known = list.filter(function (x) { return x.name === owner.name; })[0];
  if (known) return known;
  const fields = _fields(owner, namespace, model.scope);
  const item = { name: owner.name, snake: snakeName(owner.name), type: namespace + '.' + owner.name, doc: _firstLine(owner.comment) || owner.name, skip: _isSkipped(owner), fields: fields, patterns: fields.filter(function (f) { return f.pattern; }) };
  list.push(item);
  return item;
}

function _returned(method, model, zdl, where) {
  if (!method.returnType) return '';
  let type = '';
  if (method.returnType === model.name) type = model.name;
  else if (/^(Blob|AnyBlob|ImageBlob)$/.test(method.returnType)) type = 'Vec<u8>';
  else if (method.returnType === 'TextBlob') type = 'str';
  else if (_TYPES[method.returnType]) type = _TYPES[method.returnType].blood;
  else if (zdl.outputs && zdl.outputs[method.returnType]) type = _struct(model.outputs, zdl.outputs[method.returnType], model).name;
  else refuse(where, 'returning ' + method.returnType + ' is not supported');
  if (method.returnTypeIsArray) type = 'Vec<' + type + '>';
  return method.returnTypeIsOptional ? 'Option<' + type + '>' : type;
}

/** The `list` of a service whose query is written: the @paginated one, else the first without a key. It returns the aggregate. */
function _mainList(service, model, zdl) {
  const lists = valuesOf(service.methods).filter(function (m) {
    return helpers.zdl.methodRole(m, service, zdl) === 'list' && !m.paramId && m.returnType === model.name && m.returnTypeIsArray && m.parameter !== model.name;
  });
  return lists.filter(function (m) { return helpers.zdl.isMethodPaginated(m); })[0] || lists[0] || null;
}

/**
 * A command. Its role is the one of the SDK, `zdl.methodRole`, for the API, the pages and the tests: `create`, `get`, `update`, `delete`,
 * `list`, `action` or `other`. What the model does not say is left as a TODO in the body.
 */
function _method(service, method, model, zdl) {
  const where = service.name + '.' + method.name;
  const e = model.name;
  keysOf(method.options).forEach(function (o) { if (_METHOD_OPTIONS.indexOf(o) < 0) refuse(where, '@' + o + ' is not supported'); });
  if (listOf(method.rules).length) refuse(where, 'rules are not supported');
  if (method.paramIdIsOptional || method.parameterIsOptional) refuse(where, 'optional parameters are not supported');
  const paginated = !!(method.options && method.options.paginated);
  const byKey = !!method.paramId;
  if (method.naturalId && !model.naturalKey) refuse(where, e + ' has no @naturalId');
  const key = byKey ? (method.naturalId ? model.naturalKey : model.idKey) : null;
  const ofEntity = method.parameter === e;
  if (method.parameter && !ofEntity && !(zdl.inputs && zdl.inputs[method.parameter])) refuse(where, 'its parameter ' + method.parameter + ' is not ' + e + ' or an input');
  const one = method.returnType === e && !method.returnTypeIsArray;
  const maybe = !!method.returnTypeIsOptional;
  const nothing = !method.returnType;
  let role = helpers.zdl.methodRole(method, service, zdl);
  const mainList = role === 'list' ? _mainList(service, model, zdl) : null;
  if (role === 'list' && (!mainList || mainList.name !== method.name)) role = 'other'; // another query: it is not written
  const input = method.parameter && !ofEntity && role !== 'list' ? _struct(model.inputs, zdl.inputs[method.parameter], model) : null;
  // the values that no other row can have, for the tests
  (input ? input.fields : []).forEach(function (f) { f.distinct = model.fields.some(function (x) { return x.name === f.name && x.distinct; }); });
  const criteria = role === 'list' && method.parameter ? method.parameter : '';

  const params = [];
  const args = [];
  if (key) { params.push(key.params); args.push(key.args); }
  if (criteria) { params.push('criteria: ' + criteria); args.push('criteria'); }
  // the port has one query, with pages; a list without @paginated asks for all in one
  const query = { params: params.concat('page: app.runtime.PageRequest', 'sort: Vec<' + e + 'Sort>').join(', '), args: args.concat('page', 'sort').join(', ') };
  if (role === 'list' && paginated) { params.push('page: app.runtime.PageRequest', 'sort: Vec<' + e + 'Sort>'); args.push('page', 'sort'); }
  else if (role !== 'list' && method.parameter) { params.push('input: ' + method.parameter); args.push('input'); }
  const result = {
    name: method.name, fn: snakeName(method.name), role: role, criteria: criteria, input: input, inputType: criteria ? '' : method.parameter || '', ofEntity: ofEntity,
    params: params.join(', '), args: args.join(', '), key: key, options: method.options || {},
    returns: role === 'list' && paginated ? 'app.runtime.Page<' + e + '>' : _returned(method, model, zdl, where), returnsEntity: one, optional: maybe, nothing: nothing,
    checked: criteria ? 'criteria' : method.parameter ? 'input' : '',
    publishes: listOf(method.withEvents).length > 0, publish: [], published: [], where: where,
  };
  ['create', 'get', 'update', 'delete', 'list', 'action', 'other'].forEach(function (r) { result[r] = r === role; });
  result.paginated = paginated;
  result.query = query;
  // the body writes what returns the aggregate or nothing; the rest, as a create that returns an `output`, has its role and a TODO
  result.writable = role === 'list' || role === 'get' && one || role === 'delete' && nothing || ['create', 'update', 'action'].indexOf(role) >= 0 && (nothing || one && !(role === 'create' && maybe));

  // the errors of the method, as `Payment | VoidFailed | PaymentNotFound`
  result.errors = listOf(method.errors).map(function (error) {
    const payload = error.output && zdl.outputs && zdl.outputs[error.name] ? _struct(model.outputs, zdl.outputs[error.name], model).name : '';
    return { name: error.name, payload: payload, commit: listOf(method.commitOn).indexOf(error.name) >= 0, status: Number(helpers.zdl.errorHttpStatus(method, error.name)), pattern: error.name + (payload ? '(v)' : ''), value: error.name + (payload ? '(v.clone())' : '') };
  });
  result.commits = result.errors.filter(function (x) { return x.commit; });
  // one query needs no transaction, and several see one snapshot; what an unwritten command with @get does is only to read
  const reads = !result.publishes && !result.commits.length;
  result.plain = reads && role === 'get';
  result.transaction = reads && (role === 'list' || role === 'other' && !!result.options.get) ? 'ReadOnly' : 'Transactional';
  result.writes = result.transaction === 'Transactional';
  // the option goes on a parameter, so a command without one gets an empty one
  result.commitOn = result.commits.map(function (x) { return model.error + '.' + x.name; }).join(', ');
  result.txParams = result.commitOn ? '@tx.Transactional(commit_on: "' + result.commitOn + '") ' + (result.params || '_options: ()') : result.params;
  result.txArgs = result.commitOn && !result.args ? '()' : result.args;
  _body(result, method, model);
  return result;
}

/** What the generated body of a command does, and what it leaves to write. */
function _body(m, method, model) {
  const e = model.name;
  const state = model.lifecycle;
  const from = state && method.transition ? listOf(method.transition.from) : [];
  const to = state ? _target(method) : '';
  const known = function (v) { if (state.names.indexOf(v) < 0) refuse(m.where, v + ' is not a value of ' + state.type); return v; };
  const stateValue = function (v) { return state.optional ? '.Some(.' + known(v) + ')' : '.' + known(v); };
  const todo = [];
  const sets = [];
  m.from = from;
  m.to = to;
  if (method.transition && !state) refuse(m.where, e + ' has no @lifecycle for its @transition');
  if (state && method.transition && !to && listOf(method.transition.to).length) todo.push('set `' + state.snake + '` to ' + listOf(method.transition.to).join(' or '));
  m.guard = from.length ? 'found.' + state.snake + ' is ' + from.map(stateValue).join(' | ') : '';
  if (m.create) {
    const missing = [];
    if (!m.ofEntity) model.fields.forEach(function (f) {
      if (f.isState) return;
      const source = m.input.fields.filter(function (x) { return x.name === f.name; })[0];
      const value = source ? _assigned(f, source) : null;
      if (value) sets.push(f.snake + ': ' + value);
      else if (!f.optional && !(f.many && !f.minItems)) missing.push(f.name);
    });
    if (state) sets.push(state.snake + ': ' + stateValue(to || state.initial));
    if (missing.length) { m.unknown = true; todo.push(m.input.name + ' does not give ' + missing.join(', ') + ', which ' + e + ' needs: set it and insert'); }
    m.value = m.ofEntity ? (sets.length ? e + ' { ' + sets.join(', ') + ', ..input.clone() }' : 'input') : e + ' { ' + sets.join(', ') + ' }';
  }
  if (m.update || m.action) {
    const kept = model.fields.filter(function (f) { return f.naturalId; });
    m.load = !(m.ofEntity && !state && !kept.length);
    if (m.ofEntity) {
      sets.push(m.load ? 'id: found.id' : 'id');
      kept.forEach(function (f) { sets.push(f.snake + ': found.' + f.snake + f.clone); });
      if (state) sets.push(state.snake + ': ' + (to ? stateValue(to) : 'found.' + state.snake));
    } else {
      if (m.input) m.input.fields.forEach(function (x) {
        const f = model.fields.filter(function (y) { return y.name === x.name && !y.isState && !y.naturalId; })[0];
        const value = f ? _assigned(f, x) : null;
        if (value) sets.push(f.snake + ': ' + value); else if (!f || !f.naturalId) todo.push('use `input.' + x.snake + '`');
      });
      if (to) sets.push(state.snake + ': ' + stateValue(to));
      if (!sets.length) { m.unknown = true; if (!todo.length) todo.push('the model does not say what this command changes'); }
    }
    m.value = m.ofEntity ? e + ' { ' + sets.join(', ') + ', ..input.clone() }' : sets.length ? e + ' { ' + sets.join(', ') + ', ..found.clone() }' : 'found';
  }
  if (m.other) { m.unknown = true; todo.push('the model does not say what this command does'); }
  else if (!m.writable) { m.unknown = true; todo.push('the model does not say how to make what this command returns'); }
  m.errors.forEach(function (x) { todo.push('fail with `' + model.error + '.' + x.name + '` when it is the case' + (x.commit ? '; what was saved before stays saved' : '')); });
  _published(m, method, model, todo);
  _listeners(method).filter(function (x) { return x.zdl && !zdlSpace(model.scope.zdl).module; }).forEach(function (x) { todo.push('call it when ' + x.zdl + ' publishes ' + x.event + ' (the events of another module are not supported)'); });
  m.todo = todo;
  m.absent = m.optional ? 'return .None' : 'fail ' + model.error + '.NotFound';
  m.finder = m.key ? m.key.finder : '';
  m.changes = m.update || m.action;
  m.queryArgs = m.list ? (m.paginated ? m.args : (m.criteria ? 'criteria, ' : '') + 'app.runtime.PageRequest { number: 0, size: std.i64.MAX }, []') : '';
  m.checksState = m.unknown && !!m.guard;
  m.byNaturalKey = !!m.key && m.key === model.naturalKey;
}

// ---------------------------------------------------------------- events

/** The occurrences of @listener in a method: `[{ event, zdl }]`. */
function _listeners(method) {
  const all = listOf(method.optionsList).filter(function (o) { return o.name === 'listener'; }).map(function (o) { return o.value; });
  return all.length ? all : method.options && method.options.listener ? [method.options.listener] : [];
}

/** The service whose aggregate declares an event: the one of its @copy, else the first that publishes it, else the first one. */
function _eventOwner(event, zdl) {
  const services = valuesOf(zdl.services);
  const copy = event.options && event.options.copy;
  return services.filter(function (s) { return s.aggregates[0] === copy; })[0]
    || services.filter(function (s) { return valuesOf(s.methods).some(function (m) { return helpers.zdl.methodEvents(m).indexOf(event.name) >= 0; }); })[0]
    || services[0];
}

/** An event, in the namespace of the aggregate that declares it. `scope` is the one of that aggregate, or a new one to only read the event. */
function eventModel(name, where, zdl, scope) {
  const event = (zdl.events || {})[name];
  if (!event) refuse(where, 'the event ' + name + ' is not in the model');
  const namespace = zdlSpace(zdl).namespace + '.' + snakeName(_eventOwner(event, zdl).aggregates[0]);
  valuesOf(event.fields).forEach(function (f) {
    const type = !f.isEnum && (zdl.entities || {})[f.type];
    if (type && type.options && type.options.aggregate) refuse(name + '.' + f.name, 'an aggregate cannot be inside an event: use its fields, or @copy(' + f.type + ')');
  });
  const fields = _fields(event, namespace, scope || { zdl: zdl, nested: [] }, true);
  return { name: name, type: namespace + '.' + name, snake: snakeName(name), doc: (_firstLine(event.comment || event.javadoc) || name).replace(/\.$/, ''), fields: fields };
}

/**
 * The payload of an event: each field from the first of `sources` (`{ ref, fields, id, version }`) that has one with the same name and type.
 * `missing` are the ones without a value: the required ones, without which there is no payload, and the optional ones, which stay empty.
 */
function eventPayload(event, sources) {
  const required = [];
  const optional = [];
  const values = [];
  event.fields.forEach(function (f) {
    let value = null;
    sources.forEach(function (s) {
      if (value) return;
      const some = function (v) { return f.optional ? '.Some(' + v + ')' : v; };
      if (f.name === 'id' && s.id && f.blood === 'i64') value = some(s.id);
      else if (f.name === 'version' && s.version && (f.blood === 'i32' || f.blood === 'i64')) value = some(s.version + (f.blood === 'i32' ? '.to_i32()' : ''));
      else {
        const source = s.fields.filter(function (x) { return x.name === f.name; })[0];
        if (source) value = _assigned(f, source, s.ref);
      }
    });
    if (value) values.push(f.snake + ': ' + value); else (f.optional || f.many ? optional : required).push(f.name);
  });
  return { literal: event.type.replace(/^.*\./, '') + ' { ' + values.join(', ') + ' }', required: required, optional: optional };
}

/** What the body of a command publishes, after it saved. The alternative events, and the ones without a value for a required field, are a TODO. */
function _published(m, method, model, todo) {
  const zdl = model.scope.zdl;
  const saves = (m.create || m.update || m.action) && !m.unknown;
  const removes = m.delete && !m.unknown;
  const sources = saves ? [{ ref: 'saved', id: 'saved.id', version: 'saved.version', fields: model.fields }] : [];
  if (removes) sources.push(m.key === model.naturalKey ? { ref: 'found', id: 'found.id', version: 'found.version', fields: model.fields } : { ref: '', id: 'id', fields: [] });
  if (m.input) sources.push({ ref: 'input', fields: m.input.fields });
  listOf(method.withEvents).forEach(function (v) {
    if (typeof v !== 'string') { listOf(v).forEach(function (n) { eventModel(n, m.where, zdl); }); todo.push('publish ' + listOf(v).map(function (n) { return '`' + n + '`'; }).join(' or ') + ', with `events.publish(...)?`'); return; }
    const event = eventModel(v, m.where, zdl);
    const payload = eventPayload(event, sources);
    if (!saves && !removes) { todo.push('publish `' + v + '`, with `events.publish(...)?`'); return; }
    if (payload.required.length) { todo.push('publish `' + v + '`, with `events.publish(...)?`: the model does not say the value of ' + payload.required.join(', ')); return; }
    if (payload.optional.length) m.publish.push('// TODO: `' + v + '` also has ' + payload.optional.join(', '));
    m.publish.push(publishCall(event, payload, model));
    m.published.push(v);
  });
  // a body declares only what it uses, so the one that does not publish yet says what to add
  if (m.publishes && !m.publish.length) todo.push('to publish, add `tx.Current, events.Publisher` to `needs` and `events.ListenerFailed` to `fails`');
  m.returnsSaved = m.publish.length > 0 && saves;
  m.savedUnused = m.nothing && !m.publish.length;
}

function publishCall(event, payload, model) { return 'events.publish(' + (event.type.indexOf(model.namespace + '.') === 0 ? '' : event.type.replace(/[^.]*$/, '')) + payload.literal + ')?'; }

/**
 * The functions that listen, for the commands of an aggregate with @listener({event: X}). The shapes are the ones of the SDK:
 * an input is mapped by name, an id is left to write, and the rest needs custom code.
 */
function _listenerFns(service, model, zdl) {
  const result = [];
  valuesOf(service.methods).forEach(function (method) {
    const m = model.methods.filter(function (x) { return x.name === method.name; })[0];
    _listeners(method).forEach(function (x) {
      if (!x || !x.event) refuse(m.where, '@listener needs an event: @listener({event: SomeEvent})');
      if (x.zdl && !zdlSpace(zdl).module) return; // the body of the command says so
      const from = x.zdl ? referencedZdl(x.zdl, m.where, zdl) : zdl;
      if (x.zdl && !(from.events || {})[x.event]) refuse(m.where, 'the event ' + x.event + ' is not in the ZDL ' + x.zdl);
      const event = eventModel(x.event, m.where, from);
      const custom = !!m.options.paginated || !!method.naturalId || !!method.parameterIsArray || (method.parameter ? !m.input : !m.key);
      const fn = { fn: m.fn + '_on_' + event.snake, event: event, method: m, command: m.fn, custom: custom, needsId: !custom && !!m.key, values: [], lacks: [], ignored: [], invalid: false, mapped: [] };
      if (!custom && m.input) m.input.fields.forEach(function (f) {
        const source = event.fields.filter(function (e) { return e.name === f.name; })[0];
        const value = source ? _listened(f, source, model) : null;
        if (value) { fn.values.push(f.snake + ': ' + value.text); fn.mapped.push({ field: f, source: source }); if (value.fails) fn.invalid = true; } else (f.optional || f.many ? fn.ignored : fn.lacks).push(f.name);
      });
      fn.complete = !custom && !fn.needsId && !fn.lacks.length;
      fn.calls = !custom && !fn.lacks.length;
      fn.uses = fn.mapped.length > 0 && fn.calls;
      fn.fails = model.error + (m.checked || fn.invalid ? ', app.runtime.InvalidField' : '');
      if (!fn.calls) fn.fails = model.error;
      fn.args = (m.key && !custom ? m.key.fields.map(function (k) { return k.snake; }) : []).concat(m.input ? [m.input.name + ' { ' + fn.values.join(', ') + ' }'] : []).join(', ');
      if (result.some(function (y) { return y.fn === fn.fn; })) refuse(m.where, 'two @listener of the same event');
      result.push(fn);
    });
  });
  return result;
}

/** The model of another ZDL, by its name in the `apis` block. Only its own declarations are there: the SDK does not process it. */
function referencedZdl(name, where, zdl) {
  const api = valuesOf(zdl.apis).filter(function (a) { return a.type === 'zdl' && a.name === name; })[0];
  if (!api) refuse(where, name + ' is not a zdl of the `apis` block');
  if (!api.model) refuse('apis.' + name, 'the ZDL ' + api.uri + ' was not found');
  return api.model;
}

/** The value of a field of an input taken from the event. An enum of the ZDL is another type in each aggregate. */
function _listened(target, source, model) {
  const value = 'event.' + source.snake;
  const absent = 'fail app.runtime.invalid_field("' + target.name + '", "is not in the event")';
  if (target.enumName && target.enumName === source.enumName && target.blood !== source.blood) {
    if (!source.optional) return { text: target.optional ? target.blood + '.parse(' + value + '.text())' : target.blood + '.parse(' + value + '.text()) ?? ' + absent, fails: !target.optional };
    return target.optional ? { text: 'if ' + value + ' is .Some(v) { ' + target.blood + '.parse(v.text()) } else { .None }' }
      : { text: 'if ' + value + ' is .Some(v) { ' + target.blood + '.parse(v.text()) ?? ' + absent + ' } else { ' + absent + ' }', fails: true };
  }
  if (target.blood !== source.blood) return null;
  if (source.optional && !target.optional) return { text: value + source.clone + ' ?? ' + absent, fails: true };
  return { text: _assigned(target, source, 'event') };
}

/** Whether the project has events: then it uses the bus and its table. */
function hasEvents(zdl) { return keysOf(zdl.events).length > 0; }
function declaresEvents(service, zdl) { const m = aggregate(service, zdl); return m.events.length > 0; }
function hasListeners(service, zdl) { const m = aggregate(service, zdl); return m.listeners.length > 0; }

// ---------------------------------------------------------------- the contract

/** The contract, or null when the ZDL declares none: then the project has only pages. */
function contractOf(zdl) {
  valuesOf(zdl.apis).forEach(function (api) {
    if (api.type === 'openapi' && api.role !== 'provider') refuse('apis.' + api.name, 'only openapi(provider) is supported');
  });
  const apis = valuesOf(zdl.apis).filter(function (api) { return api.type === 'openapi'; }); // asyncapi and zdl are for events
  if (!apis.length) return null;
  if (apis.length > 1) refuse('apis', 'only one openapi(provider) document is supported, and the ZDL declares ' + apis.length);
  if (!apis[0].model) refuse('apis.' + apis[0].name, 'the document ' + apis[0].uri + ' was not found');
  return apis[0].model;
}

/** The path of the first server: `http://localhost:8080/api` gives `/api`. */
function _prefix(doc) {
  const server = listOf(doc.servers)[0];
  if (!server) return '';
  if (/[{}]/.test(server.url)) refuse('openapi servers', 'the first server cannot have variables: ' + server.url);
  return server.url.replace(/^[a-z]+:\/\/[^\/]*/, '').replace(/\/$/, '');
}

const _FORMATS = { date: 'app.runtime.Date', 'date-time': 'app.runtime.Instant', uuid: 'app.runtime.Uuid' };

/** Blood type of a schema that is not an object, or '' for another one. An enum of the contract is one of `enums`, the ones of the ZDL. */
function _scalar(schema, enums) {
  const values = listOf(schema.enum);
  if (schema.type === 'string' && values.length) {
    const known = listOf(enums).filter(function (e) { return e.names.length === values.length && e.names.every(function (n) { return values.indexOf(n) >= 0; }); });
    const named = known.filter(function (e) { return e.name === schema['x--schema-name']; })[0] || known[0];
    if (named) return named.type;
  }
  if (schema.type === 'string') return _FORMATS[schema.format] || 'str';
  if (schema.type === 'number') return 'app.runtime.Decimal';
  if (schema.type === 'boolean') return 'bool';
  if (schema.type === 'integer') return schema.format === 'int32' ? 'i32' : 'i64';
  return '';
}

function _schemaName(schema, where) {
  const name = (schema['x--schema-name'] || schema['x-business-entity']);
  if (!name) refuse(where, 'only schemas of components.schemas are supported, not inline ones');
  return name;
}

/** Adds the struct of a schema, and the ones it uses, to `dtos` (in order of use, once each). */
function _dto(schema, where, dtos) {
  const name = _schemaName(schema, where);
  const known = dtos.filter(function (d) { return d.schema === name; })[0];
  if (known) return known;
  if (!schema.properties) refuse('schema ' + name, 'only objects with properties are supported');
  const required = listOf(schema.required);
  const properties = keysOf(schema.properties).map(function (key) {
    const p = schema.properties[key];
    const at = 'schema ' + name + '.' + key;
    let type = _scalar(p, dtos.enums);
    let itemDto = null;
    let objectDto = null;
    if (!type && p.type === 'array' && p.items) {
      if (!_scalar(p.items, dtos.enums)) itemDto = _dto(p.items, at, dtos);
      type = 'Vec<' + (itemDto ? itemDto.name : _scalar(p.items, dtos.enums)) + '>';
    }
    if (!type && p.properties) {
      objectDto = _dto(p, at, dtos);
      type = objectDto.name;
    }
    if (!type) refuse(at, 'type ' + (p.type || 'without name') + ' is not supported');
    const snake = bloodIdent(snakeName(key));
    const optional = required.indexOf(key) < 0;
    const json = [];
    if (snake !== key) json.push('rename: "' + key + '"');
    if (optional) json.push('omit_empty: true');
    return {
      name: key, snake: snake, optional: optional, doc: _firstLine(p.description), schema: p, where: at,
      scalar: _scalar(p, dtos.enums), itemDto: itemDto, objectDto: objectDto, owner: 'dto', checks: [], type: optional ? 'Option<' + type + '>' : type, defaultValue: optional ? ' = .None' : '',
      attribute: json.length ? '@std.Json(' + json.join(', ') + ') ' : '',
    };
  });
  const dto = { schema: name, name: name + 'Dto', properties: properties, request: false, patterns: [] };
  dtos.push(dto);
  return dto;
}

function textOf(value) { return value === undefined || value === null ? '' : String(value); }

/** Marks a schema as the body of a request: its `validate` checks the constraints of the contract. */
function _request(dto) {
  if (dto.request) return;
  dto.request = true;
  dto.properties.forEach(function (p) {
    const s = p.schema;
    _UNCHECKED.forEach(function (k) {
      if (k === 'enum' && p.scalar && p.scalar !== 'str') return; // the decoder checks it
      if (s[k] !== undefined && s[k] !== null && s[k] !== false) refuse(p.where, k + ' is not supported in a request');
      if (s.type === 'array' && s.items[k] !== undefined && s.items[k] !== null && s.items[k] !== false) refuse(p.where, k + ' is not supported in a request');
    });
    if (p.scalar === 'str' && s.format) refuse(p.where, 'format ' + s.format + ' is not supported in a request');
    if (s.type === 'array' && _scalar(s.items) && (s.items.minLength || s.items.maxLength || s.items.pattern || s.items.format)) refuse(p.where, 'constraints in the items of an array are not supported in a request');
    if ((s.readOnly || s.writeOnly) && p.name !== 'id' && p.name !== 'version') refuse(p.where, 'readOnly and writeOnly are only supported in id and version');
    const value = p.optional ? 'v' : 'dto.' + p.snake;
    const items = s.type === 'array' && (s.minItems || s.maxItems) ? ['app.runtime.items("' + p.name + '", ' + value + '.len(), ' + Number(s.minItems || 0) + ', ' + (s.maxItems ? Number(s.maxItems) : 'std.u64.MAX') + ')?'] : [];
    if (p.objectDto) {
      _request(p.objectDto);
      p.checks = [value + '.validate()?'];
    } else if (p.itemDto) {
      _request(p.itemDto);
      p.checks = ['for item in ' + value + ' { item.validate()? }'];
    } else if (s.type === 'array') {
      if (_scalar(s.items) === 'str') p.checks = ['for item in ' + value + ' { app.runtime.storable("' + p.name + '", item)? }'];
    } else {
      const rule = {
        name: p.name, blood: p.scalar, where: p.where, min: textOf(s.minimum), max: textOf(s.maximum), minlength: Number(s.minLength || 0), maxlength: Number(s.maxLength || 0), pattern: s.pattern || '',
        patternConst: snakeName(dto.schema).toUpperCase() + '_' + p.snake.toUpperCase(), patternText: bloodDollars(JSON.stringify(s.pattern || '')),
      };
      if (rule.pattern) dto.patterns.push(rule);
      p.checks = _checks(rule, value);
    }
    p.checks = items.concat(p.checks);
    p.checksOnOneLine = p.checks.length === 1;
  });
}

function _operations(doc) {
  const operations = [];
  keysOf(doc.paths).forEach(function (path) {
    const shared = listOf(doc.paths[path].parameters);
    _VERBS.forEach(function (verb) {
      const operation = doc.paths[path][verb];
      if (!operation) return;
      if (!operation.operationId) refuse(verb + ' ' + path, 'the operation needs an operationId');
      operations.push({ id: operation.operationId, path: path, verb: verb, operation: operation, tag: listOf(operation.tags)[0] || '', group: operation['x--normalizedTagName'] || 'Default', shared: shared });
    });
  });
  return operations;
}

function _jsonSchema(content, where) {
  const types = keysOf(content);
  if (types.length !== 1 || types[0] !== 'application/json' || !content['application/json'].schema) refuse(where, 'only application/json with a schema is supported');
  return content['application/json'].schema;
}

function _operation(item, dtos) {
  const o = item.operation;
  const where = 'operation ' + item.id;
  if (['get', 'post', 'put', 'patch', 'delete'].indexOf(item.verb) < 0) refuse(where, item.verb + ' is not supported');
  const result = {
    id: item.id, fn: snakeName(item.id), verb: item.verb, path: item.path, where: where, doc: _firstLine(o.description) || item.id,
    pathParams: [], query: [], queryName: helpers.naming.capitalize(item.id) + 'Query', body: null, response: null,
  };
  item.shared.concat(listOf(o.parameters)).forEach(function (p) {
    const at = where + ', parameter ' + p.name;
    const type = _scalar(p.schema || {});
    if (p.in === 'path') {
      if (!type || /^app\./.test(type)) refuse(at, 'the type is not supported');
      if (p.name !== snakeName(p.name)) refuse(at, 'only names in lower case, like `' + snakeName(p.name) + '`, are supported in a path');
      result.pathParams.push({ name: p.name, type: type });
    } else if (p.in === 'query') {
      if (/^app\./.test(type)) refuse(at, 'the format is not supported in a query');
      if (p.name !== snakeName(p.name)) refuse(at, 'only names in lower case, like `' + snakeName(p.name) + '`, are supported in a query');
      const array = p.schema && p.schema.type === 'array' && _scalar(p.schema.items || {}) === 'str';
      if (!type && !array) refuse(at, 'the type is not supported');
      const fallback = p.schema.default;
      const has = fallback !== undefined && fallback !== null;
      result.query.push({
        name: p.name, doc: _firstLine(p.description),
        type: array ? 'Vec<str>' : has || p.required ? type : 'Option<' + type + '>',
        defaultValue: array || p.required && !has ? '' : has ? ' = ' + (type === 'str' ? bloodDollars(JSON.stringify(fallback)) : fallback) : ' = .None',
      });
    } else refuse(at, 'parameters in ' + p.in + ' are not supported');
  });
  if (o.requestBody) {
    if (!o.requestBody.required) refuse(where, 'the request body must be `required: true`');
    const schema = _jsonSchema(o.requestBody.content, where + ', request body');
    result.body = _dto(schema, where + ', request body', dtos);
    _request(result.body);
  }
  const success = keysOf(o.responses).filter(function (s) { return /^2/.test(s); });
  if (success.length !== 1 || !/^2\d\d$/.test(success[0])) refuse(where, 'it must declare exactly one success status');
  result.status = success[0];
  const content = o.responses[success[0]].content;
  if (keysOf(content).length) {
    const schema = _jsonSchema(content, where + ', response');
    result.response = _dto(schema, where + ', response', dtos);
  }
  return result;
}

function _sameType(property, field) {
  if (property.scalar !== field.blood) refuse(property.where, 'its type is ' + (property.scalar || property.schema.type) + ' in openapi.yml and ' + field.blood + ' in the ZDL (' + field.where + ')');
  if (property.optional !== field.optional) refuse(property.where, '`required` must be the same in openapi.yml and in the ZDL (' + field.where + ')');
}

/** A nested schema against the nested type of the ZDL. A list can be optional in the contract: one that is missing is empty. */
function _sameStructure(property, field) {
  const dto = field.many ? property.itemDto : property.objectDto;
  const same = field.nested ? !!dto : property.type.replace(/^Option<(.*)>$/, '$1') === field.blood;
  if (!same) refuse(property.where, 'its type is not the one of the ZDL (' + field.where + ')');
  if (!field.many && property.optional !== field.optional) refuse(property.where, '`required` must be the same in openapi.yml and in the ZDL (' + field.where + ')');
  if (dto) _matchFields(dto, field.nested, field.nested.fields, field.child);
}

/** The value of a field of the domain taken from a DTO, and the other way round. A nested type gets its own mapping functions. */
function _toDomain(field, property, model) {
  const value = 'dto.' + property.snake;
  if (!field.structured) return value + field.clone;
  const list = property.optional ? '(' + value + '.clone() ?? [])' : value;
  if (!field.nested) return property.optional ? value + '.clone() ?? []' : value + '.clone()';
  const map = _mapNested(field.many ? property.itemDto : property.objectDto, field.nested, model);
  if (field.many) return '[x.' + map.fn + '() for x in ' + list + ']';
  return field.optional ? 'if ' + value + ' is .Some(x) { .Some(x.' + map.fn + '()) } else { .None }' : value + '.' + map.fn + '()';
}

function _ofDomain(field, property, model) {
  const value = 'c.' + field.snake;
  if (!field.structured) return value + field.clone;
  if (!field.nested) return property.optional ? '.Some(' + value + '.clone())' : value + '.clone()';
  const map = _mapNested(field.many ? property.itemDto : property.objectDto, field.nested, model);
  if (field.many) return property.optional ? '.Some([' + map.dto + '.of(x) for x in ' + value + '])' : '[' + map.dto + '.of(x) for x in ' + value + ']';
  return field.optional ? 'if ' + value + ' is .Some(x) { .Some(' + map.dto + '.of(x)) } else { .None }' : map.dto + '.of(' + value + ')';
}

function _mapNested(dto, nested, model) {
  const known = model.nestedDtos.filter(function (x) { return x.dto === dto.name; })[0];
  if (known) return known;
  const map = { dto: dto.name, fn: 'to_' + nested.snake, type: nested.type, toFields: [], ofFields: [] };
  model.nestedDtos.push(map);
  dto.properties.forEach(function (p) {
    const field = nested.fields.filter(function (f) { return f.name === p.name; })[0];
    if (field) {
      map.toFields.push({ snake: field.snake, value: _toDomain(field, p, model) });
      map.ofFields.push({ snake: p.snake, value: _ofDomain(field, p, model) });
    } else if (p.name === 'id') {
      map.toFields.push({ snake: 'id', value: p.optional ? 'dto.id ?? 0' : 'dto.id' });
      map.ofFields.push({ snake: 'id', value: p.optional ? '.Some(c.id)' : 'c.id' });
    } else { // the version of a nested entity: the aggregate has only one
      if (!p.optional) refuse(p.where, 'only the aggregate has a version: it must be optional here');
      map.ofFields.push({ snake: p.snake, value: '.None' });
    }
  });
  return map;
}

/** The schema of a request or a response against the fields of the ZDL: same names and types, or the mapping would not compile. */
function _matchFields(dto, owner, fields, internal) {
  const names = fields.map(function (f) { return f.name; });
  dto.properties.forEach(function (p) {
    if (internal && (p.name === 'id' || p.name === 'version')) {
      if (p.scalar !== 'i64') refuse(p.where, 'it must be an integer of 64 bits');
      return;
    }
    const at = names.indexOf(p.name);
    if (at < 0) refuse(p.where, owner.name + ' has no field with that name in the ZDL');
    if (fields[at].isState && p.scalar === fields[at].blood) return; // the commands set it, so a request may leave it out
    if (fields[at].structured) _sameStructure(p, fields[at]); else _sameType(p, fields[at]);
  });
  const present = dto.properties.map(function (p) { return p.name; });
  names.forEach(function (n, k) { if (present.indexOf(n) < 0 && !fields[k].isState) refuse('schema ' + dto.schema, 'it has no property ' + n + ', which ' + owner.name + ' has in the ZDL'); });
}

function dtoProperty(dto, name) { return dto.properties.filter(function (p) { return p.name === name; })[0]; }

function _mapEntity(dto, model) {
  _matchFields(dto, model, model.fields, true);
  const id = dtoProperty(dto, 'id');
  const version = dtoProperty(dto, 'version');
  return {
    dto: dto.name, input: false, output: false, readOnlyId: !!(id && id.schema.readOnly),
    toFields: (version ? [{ snake: 'version', value: version.optional ? 'dto.version ?? 0' : 'dto.version' }] : [])
      .concat(model.fields.map(function (f) {
        const p = dtoProperty(dto, f.name);
        if (!f.isState || p && p.optional === f.optional) return { snake: f.snake, value: _toDomain(f, p, model) };
        const initial = '.' + model.lifecycle.initial;
        return { snake: f.snake, value: f.optional ? (p ? '.Some(dto.' + f.snake + ')' : '.Some(' + initial + ')') : p ? 'dto.' + f.snake + ' ?? ' + initial : initial };
      })),
    ofFields: dto.properties.map(function (p) {
      const field = model.fields.filter(function (f) { return f.name === p.name; })[0];
      return { snake: p.snake, value: field && field.structured ? _ofDomain(field, p, model) : field && field.optional !== p.optional ? (p.optional ? '.Some(c.' + field.snake + ')' : 'c.' + field.snake + ' ?? .' + model.lifecycle.initial) : field ? 'c.' + field.snake + field.clone : p.optional ? '.Some(c.' + p.name + ')' : 'c.' + p.name };
    }),
  };
}

function _mapPage(dto, model, item) {
  const values = {
    number: 'page.number', numberOfElements: 'page.content.len().to_i64()', size: 'page.size', totalElements: 'page.total_elements',
    totalPages: 'page.total_pages()', content: '[' + item + '.of(c) for c in page.content]',
  };
  return {
    dto: dto.name,
    fields: dto.properties.map(function (p) {
      if (!values[p.name]) refuse(p.where, 'a page only has ' + keysOf(values).join(', '));
      if (p.name !== 'content' && p.scalar !== 'i64') refuse(p.where, 'it must be an integer of 64 bits');
      return { snake: p.snake, value: p.optional ? '.Some(' + values[p.name] + ')' : values[p.name] };
    }),
  };
}

/** Joins an operation of the contract to the command that it calls, and refuses what the layer could not pass on. */
function _connect(operation, method, model) {
  const where = operation.where;
  const once = function (list, item) {
    const known = list.filter(function (x) { return x.dto === item.dto; })[0];
    if (known) return known;
    list.push(item);
    return item;
  };
  const key = method.key ? method.key.fields : [];
  if (operation.pathParams.length !== key.length) refuse(where, key.length ? 'it needs ' + key.length + ' path parameter(s): ' + key.map(function (k) { return k.name; }).join(', ') : 'it cannot have path parameters');
  key.forEach(function (k, n) {
    if (operation.pathParams[n].type !== k.blood) refuse(where, key.length === 1 && k.name === 'id' ? 'the id must be an integer of 64 bits' : 'the path parameter ' + operation.pathParams[n].name + ' must have the type of ' + k.name);
  });
  if (!method.list && operation.query.length) refuse(where, 'query parameters are only supported in a search');
  operation.command = method.fn;
  if (method.other || method.list && !method.paginated || method.returns && !method.returnsEntity && !method.list) return; // its answer is written by hand
  operation.method = method;
  if (!!operation.body !== !!(method.inputType || method.criteria)) refuse(where, operation.body ? 'it cannot have a request body' : 'it needs a request body');
  if (operation.response && method.nothing) refuse(where, 'it cannot have a response body');
  if (!operation.response && !method.nothing && !method.action) refuse(where, 'it needs a response body');
  const callArgs = operation.pathParams.map(function (p) { return p.name; });
  if (method.ofEntity) {
    once(model.entityDtos, _mapEntity(operation.body, model)).input = true;
    const version = dtoProperty(operation.body, 'version');
    if (method.update && !version) refuse(where, 'the request body needs `version`, to detect concurrent changes');
    operation.checkVersion = method.update && version.optional;
    callArgs.push('body.to_' + model.folder + '()');
  } else if (method.input) {
    _matchFields(operation.body, method.input, method.input.fields, false);
    once(model.inputDtos, { dto: operation.body.name, fn: 'to_' + method.input.snake, type: method.input.type, fields: method.input.fields.map(function (f) { return f.snake + ': ' + _toDomain(f, dtoProperty(operation.body, f.name), model); }).join(', ') });
    callArgs.push('body.to_' + method.input.snake + '()');
  }
  if (method.returnsEntity && operation.response) once(model.entityDtos, _mapEntity(operation.response, model)).output = true;
  const call = model.namespace + '.' + method.fn + '(' + callArgs.join(', ') + ')?';
  const found = method.get ? 'found' : 'saved';
  operation.lines = method.nothing ? [call]
    : method.optional ? ['let .Some(' + found + ') = ' + call + ' else { fail ' + model.namespace + '.' + model.error + '.NotFound }'].concat(operation.response ? [operation.response.name + '.of(' + found + ')'] : [])
    : [operation.response ? operation.response.name + '.of(' + call + ')' : 'let _ = ' + call];
  operation.failures = method.errors.map(function (x) {
    return { pattern: model.namespace + '.' + model.error + '.' + x.pattern, answer: 'app.runtime.web.failure(' + x.status + ', "' + x.name + '", ' + (x.payload ? 'std.json.encode(v)' : '"null"') + ')' };
  });
  operation.tries = !method.list && (!!operation.body || operation.failures.length > 0);
  operation.plain = !method.list && !operation.tries;
  if (method.list) {
    const params = operation.query.map(function (q) { return q.name + ' ' + q.type; }).sort().join(', ');
    if (params !== 'limit i32, page i32, sort Vec<str>') refuse(where, 'a search needs the query parameters page and limit (int32, with a default) and sort (array of strings)');
    if (method.criteria) {
      _matchFields(operation.body, model.criteria, model.criteria.fields, false);
      once(model.inputDtos, {
        dto: operation.body.name, fn: 'to_criteria', type: model.namespace + '.' + model.criteria.name,
        fields: model.criteria.fields.map(function (f) { return f.snake + ': dto.' + f.snake + f.clone; }).join(', '),
      });
    }
    const content = dtoProperty(operation.response, 'content');
    if (!content || !content.schema.items || !content.schema.items.properties) refuse(where, 'the response needs `content`, an array of ' + model.name);
    const item = _dto(content.schema.items, where, model.dtos);
    const output = once(model.entityDtos, _mapEntity(item, model));
    output.output = true;
    once(model.pageDtos, _mapPage(operation.response, model, item.name));
  }
}

// ---------------------------------------------------------------- aggregates

/** The service of each operation: the one with its ZDL method, else the one whose operations have the same tag, else none. */
function _owners(zdl, operations) {
  const owners = {};
  const tags = {};
  valuesOf(zdl.services).forEach(function (service) {
    operations.forEach(function (o) {
      if (!_methodOf(service, o.id)) return;
      if (owners[o.id]) refuse('operation ' + o.id, 'two ZDL services have a method for it');
      owners[o.id] = service.name;
      if (o.tag && !tags[o.tag]) tags[o.tag] = service.name;
    });
  });
  operations.forEach(function (o) { if (!owners[o.id]) owners[o.id] = tags[o.tag] || ''; });
  return owners;
}

function _methodOf(service, operationId) {
  return valuesOf(service.methods).filter(function (m) {
    return (m.options && typeof m.options.operationId === 'string' ? m.options.operationId : m.name) === operationId;
  })[0];
}

function _checkModel(zdl) {
  if (keysOf(zdl.aggregates).length) refuse('aggregate ' + keysOf(zdl.aggregates)[0], '`aggregate X (Root)` is not supported, use @aggregate');
  const roots = [];
  valuesOf(zdl.services).forEach(function (s) {
    if (listOf(s.aggregates).length !== 1) refuse(s.name, 'a service must have exactly one aggregate');
    if (roots.indexOf(s.aggregates[0]) >= 0) refuse(s.name, s.aggregates[0] + ' already has a service');
    roots.push(s.aggregates[0]);
  });
  if (!roots.length) refuse('services', 'the ZDL declares none');
  const owns = function (parent, child) {
    const to = zdl.entities[child];
    return roots.indexOf(parent) >= 0 && !!to && !(to.options && to.options.aggregate)
      && listOf(zdl.entities[parent].relationships).some(function (r) { return r.type === 'OneToMany' && r.ownerSide && r.isCollection && r.otherEntityName === child; });
  };
  const children = [];
  roots.forEach(function (name) {
    listOf((zdl.entities[name] || {}).relationships).forEach(function (r) {
      if (!owns(name, r.otherEntityName)) return;
      if (children.indexOf(r.otherEntityName) >= 0) refuse(r.otherEntityName, 'it can only be in one relationship');
      children.push(r.otherEntityName);
    });
  });
  valuesOf(zdl.entities).forEach(function (e) {
    const options = e.options || {};
    if (options.aggregate && roots.indexOf(e.name) < 0) refuse(e.name, 'no service has this aggregate');
    if (!options.aggregate && !options.embedded && children.indexOf(e.name) < 0) refuse(e.name, 'only @aggregate entities, and the ones that an aggregate owns with a OneToMany, are supported');
    listOf(e.relationships).forEach(function (r) {
      const parent = r.ownerSide && r.type === 'OneToMany' ? e.name : r.otherEntityName;
      const child = parent === e.name ? r.otherEntityName : e.name;
      if (!/^(OneToMany|ManyToOne)$/.test(r.type) || !owns(parent, child)) refuse(e.name + '.' + (r.fieldName || r.otherEntityName), 'only a OneToMany from an aggregate to an entity that is not an aggregate is supported');
    });
    keysOf(e.options).forEach(function (o) { if (_ENTITY_OPTIONS.indexOf(o) < 0) refuse(e.name, '@' + o + ' is not supported'); });
    if (!keysOf(e.fields).length) refuse(e.name, 'it has no fields');
  });
}

/** The variants of the error enum: the ones of every aggregate, the ones that its commands need, and the ones that the ZDL declares. */
function _errors(model, fields, natural) {
  const own = [{ name: 'NotFound', status: 404 }, { name: 'VersionConflict', status: 409 }];
  const doc = { AlreadyExists: 'Another ' + model.label + ' has the same ' + (natural.length ? model.naturalKey.words : fields.filter(function (f) { return f.unique; }).map(function (f) { return helpers.naming.humanize(f.name, 'lower'); }).join(' or ')) + '.' };
  if (model.methods.some(function (m) { return m.guard; })) own.push({ name: 'InvalidState', status: 409, doc: 'The state of the ' + model.label + ' does not allow the command.' });
  model.unique = natural.length > 0 || fields.some(function (f) { return f.unique || f.child && f.nested.fields.some(function (x) { return x.unique; }); });
  if (model.unique) own.push({ name: 'AlreadyExists', status: 409, doc: doc.AlreadyExists });
  if (model.methods.some(function (m) { return m.unknown; }) || model.listeners.some(function (x) { return !x.complete; })) own.push({ name: 'NotImplemented', status: 501, doc: 'The code is not written yet.' });
  if (model.publishes) own.push({ name: 'ListenerFailed', status: 500, payload: 'events.ListenerFailed', doc: 'A listener of the same transaction refused the event, so nothing was saved.' });
  own.push({ name: 'Database', status: 500 });
  const declared = [];
  model.methods.forEach(function (m) {
    m.errors.forEach(function (x) {
      if (own.concat(declared).some(function (y) { return y.name === x.name; })) return;
      declared.push({ name: x.name, status: x.status, payload: x.payload, declared: true, doc: '' });
    });
  });
  const all = own.concat(declared);
  all.forEach(function (x) { x.pattern = x.name + (x.payload ? '(v)' : ''); x.value = x.name + (x.payload ? '(v.clone())' : ''); x.any = x.name + (x.payload ? '(_)' : ''); });
  return all;
}

/** Domain of the aggregate of a service, only from the ZDL. */
function aggregate(service, zdl) {
  _checkModel(zdl);
  const entity = zdl.entities[service.aggregates[0]];
  if (!entity) refuse(service.name, service.aggregates[0] + ' is not an entity');
  const folder = snakeName(entity.name);
  if (isReservedName(folder)) refuse(entity.name, 'the name is reserved in the generated project');
  const scope = { zdl: zdl, nested: [] };
  const space = zdlSpace(zdl);
  const namespace = space.namespace + '.' + folder;
  const children = _children(entity, zdl, namespace, scope);
  const own = _fields(entity, namespace, scope);
  const fields = own.concat(children);
  const auditing = !!entity.options.auditing;
  fields.forEach(function (f) {
    if (auditing && (f.snake === 'created_date' || f.snake === 'last_modified_date')) refuse(f.where, '@auditing already adds this column');
  });
  const state = entity.lifecycle ? fields.filter(function (f) { return f.name === entity.lifecycle.field; })[0] : null;
  if (state && !state.enumName) refuse(state.where, 'the field of @lifecycle must be an enum');
  if (state) state.isState = true;
  const natural = fields.filter(function (f) { return f.naturalId; });
  natural.forEach(function (f) { if (f.optional) refuse(f.where, '@naturalId must be required'); if (['str', 'i32', 'i64'].indexOf(f.blood) < 0) refuse(f.where, '@naturalId is only supported in String, Integer and Long fields'); });
  if (natural.length === 1 && !natural[0].unique) natural[0].sqlType += ' UNIQUE';
  const keyOf = function (list, finder) {
    return {
      fields: list, finder: finder, params: list.map(function (f) { return f.snake + ': ' + f.blood; }).join(', '), args: list.map(function (f) { return f.snake; }).join(', '),
      where: list.map(function (f) { return f.column + ' = $' + f.snake; }).join(' AND '), words: list.map(function (f) { return helpers.naming.humanize(f.name, 'lower'); }).join(' and '),
    };
  };
  const columns = ['id', 'version'].concat(fields.map(function (f) { return f.child ? f.select : f.structured ? f.column + '::text AS ' + f.column : f.column; })).join(', ');
  const model = {
    name: entity.name, folder: folder, namespace: namespace, testing: space.testing, testDatabase: space.testDatabase, service: service.name,
    label: helpers.naming.humanize(entity.name, 'lower'),
    doc: (_firstLine(entity.javadoc) || entity.name).replace(/\.$/, ''),
    table: space.schema + sqlName(entity.tableName), tableSql: sqlName(entity.tableName).replace(/\\/g, ''),
    adapter: 'Postgres' + entity.classNamePlural, repository: entity.name + 'Repository', error: entity.name + 'Error', api: entity.name + 'Api', aggregate: true,
    sort: entity.name + 'Sort', sortFn: folder + '_sort', auditing: auditing,
    fields: fields, columns: columns,
    insertColumns: ['version'].concat(own.map(function (f) { return f.column; })).join(', '),
    insertValues: ['0'].concat(own.map(_parameter)).join(', '),
    assignments: ['version = version + 1'].concat(auditing ? ['last_modified_date = now()'] : [], own.map(function (f) { return f.column + ' = ' + _parameter(f); })).join(', '),
    own: own, children: children, sortable: own.filter(function (f) { return !f.structured; }), scope: scope, nested: scope.nested, rowed: fields.some(function (f) { return f.structured; }),
    methods: [], search: null, criteria: null, inputs: [], outputs: [],
    idKey: keyOf([{ name: 'id', snake: 'id', blood: 'i64', column: 'id' }], 'find'),
    naturalKey: natural.length ? keyOf(natural, 'find_by_' + natural.map(function (f) { return f.snake; }).join('_and_')) : null,
    uniqueTogether: natural.length > 1 ? natural.map(function (f) { return f.columnSql; }).join(', ') : '',
    lifecycle: state ? { name: state.name, snake: state.snake, type: state.enumName, optional: state.optional, initial: entity.lifecycle.initial, names: keysOf(zdl.enums[state.enumName].values) } : null,
  };
  if (state && model.lifecycle.names.indexOf(model.lifecycle.initial) < 0) refuse(state.where, 'the initial state ' + model.lifecycle.initial + ' is not a value of ' + state.enumName);
  model.methods = valuesOf(service.methods).map(function (m) { return _method(service, m, model, zdl); });
  if (valuesOf(service.methods).filter(function (m) { return helpers.zdl.isMethodPaginated(m); }).length > 1) refuse(service.name, 'only one @paginated method is supported');
  model.search = model.methods.filter(function (m) { return m.list; })[0] || null;
  model.findByKey = model.naturalKey && model.methods.some(function (m) { return m.key === model.naturalKey; }) ? model.naturalKey : null;
  model.events = keysOf(zdl.events).filter(function (n) { return _eventOwner(zdl.events[n], zdl).name === service.name; }).map(function (n) { return eventModel(n, n, zdl, scope); });
  model.listeners = _listenerFns(service, model, zdl);
  model.publishes = model.methods.some(function (m) { return m.publishes; });
  model.needs = ['sql.Db', 'tx.Manager', model.repository].concat(model.publishes ? ['events.Publisher'] : []).join(', ');
  model.errors = _errors(model, fields, natural);
  model.errorPayloads = model.errors.some(function (x) { return x.payload; });
  model.patterns = fields.filter(function (f) { return f.pattern; });
  if (model.search && model.search.criteria) {
    const input = zdl.inputs[model.search.criteria];
    if (!keysOf(input.fields).length) refuse(input.name, 'it has no fields');
    model.criteria = { name: input.name, fields: _fields(input, model.namespace) };
    model.criteria.fields.forEach(function (f) {
      const target = fields.filter(function (x) { return x.name === f.name; })[0];
      if (!target || target.blood !== f.blood) { f.unmapped = true; return; } // search.blood says so
      if (!f.optional && !f.text) refuse(f.where, 'a required search field must be a String');
      f.option = f.optional ? 'criteria.' + f.snake : '.Some(criteria.' + f.snake + '.clone())';
      f.column = target.column;
    });
    // the input of a command can also be the one of the search: then its struct is in inputs.blood
    model.ownCriteria = !_isSkipped(input) && !model.inputs.some(function (x) { return x.name === input.name; });
    if (model.ownCriteria) model.patterns = model.patterns.concat(model.criteria.fields.filter(function (f) { return f.pattern; }));
  }
  model.fields.forEach(function (f) { f.saved = f.structured ? (f.optional ? 'if c.' + f.snake + ' is .Some(v) { .Some(std.json.encode(v)) } else { .None }' : 'std.json.encode(c.' + f.snake + ')') : 'c.' + f.snake + f.clone; f.savedType = f.structured && f.optional ? ': Option<str>' : ''; });
  const structs = model.inputs.concat(model.outputs, model.nested, model.events);
  model.enums = _enums(structs.reduce(function (all, x) { return all.concat(x.fields); }, fields.concat(model.criteria ? model.criteria.fields : [])), zdl, model.namespace);
  const taken = [model.name, model.name + 'Row', model.error, model.repository, model.sort, model.sort + 'Field', model.api, 'CommandNeeds', 'Listeners'].concat(model.ownCriteria ? [model.criteria.name] : []);
  structs.forEach(function (x) { if (taken.indexOf(x.name) >= 0) refuse(x.name, 'the name is used by the generated code of ' + model.name); taken.push(x.name); });
  model.enums.forEach(function (e) {
    if (taken.indexOf(e.name) >= 0) refuse('enum ' + e.name, 'the name is used by the generated code of ' + model.name);
  });
  return model;
}

/** The value of a column in an INSERT or an UPDATE. */
function _parameter(f) { return '$' + f.snake + (f.structured ? '::jsonb' : ''); }

function hasNested(service, zdl) { return aggregate(service, zdl).nested.length > 0; }

/** Whether an aggregate has values that are read as JSON. */
function readsJson(zdl) { return valuesOf(zdl.services).some(function (s) { return aggregate(s, zdl).rowed; }); }

function hasInputs(service, zdl) { const m = aggregate(service, zdl); return m.inputs.concat(m.outputs).some(function (x) { return !x.skip; }); }

/** Whether the REST API answers with an error that the ZDL declares. */
function hasFailures(zdl) { return !!contractOf(zdl) && project(zdl).apis.some(function (a) { return a.operations.some(function (o) { return o.failures && o.failures.length; }); }); }

function hasEnums(service, zdl) { return aggregate(service, zdl).enums.length > 0; }

/** Whether a field of the project, or a property of the contract, has one of these types: `usesType('Date', zdl)`. `Int` is any whole number with a limit. */
function usesType(name, zdl) {
  const fields = [];
  valuesOf(zdl.services).forEach(function (s) { const m = aggregate(s, zdl); m.inputs.concat(m.outputs, m.nested).reduce(function (all, x) { return all.concat(x.fields); }, m.fields.concat(m.criteria ? m.criteria.fields : [])).forEach(function (f) { fields.push({ type: f.blood, limited: f.checks.length > 0, items: f.checks.join(' ').indexOf('app.runtime.items(') >= 0 }); });
    m.events.forEach(function (e) { e.fields.forEach(function (f) { fields.push({ type: f.blood, limited: false, items: false }); }); }); }); // nothing checks an event
  const doc = contractOf(zdl);
  if (doc) project(zdl).apis.forEach(function (a) { a.dtos.forEach(function (d) { d.properties.forEach(function (p) { fields.push({ type: p.type.replace(/^.*<|>$/g, ''), limited: p.checks.length > 0, items: p.checks.join(' ').indexOf('app.runtime.items(') >= 0 }); }); }); });
  return fields.some(function (f) { return name === 'Items' ? f.items : name === 'Int' ? f.limited && (f.type === 'i32' || f.type === 'i64') : f.type === 'app.runtime.' + name; });
}

function aggregateFolder(service, zdl) { return aggregate(service, zdl).folder; }

/** The folder of the ZDL with its last slash: '' in a project of one ZDL. */
function root(zdl) { return zdlSpace(zdl).folder; }
function isModule(zdl) { return !!zdlSpace(zdl).module; }

function hasSearch(service, zdl) { return !!aggregate(service, zdl).search; }

/** The domain of the whole project. */
function domain(zdl) {
  _checkModel(zdl);
  const aggregates = valuesOf(zdl.services).map(function (s) { return aggregate(s, zdl); });
  const statements = [];
  const table = function (name, lines) { statements.push('CREATE TABLE ' + name + ' (\n    ' + lines.join(',\n    ') + '\n)'); };
  const key = 'id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY';
  const dates = ['created_date TIMESTAMPTZ NOT NULL DEFAULT now()', 'last_modified_date TIMESTAMPTZ NOT NULL DEFAULT now()'];
  const column = function (f) { return f.columnSql + ' ' + f.sqlType; };
  aggregates.forEach(function (a) {
    table(a.tableSql, [key, 'version BIGINT NOT NULL'].concat(a.own.map(column), a.auditing ? dates : [], a.uniqueTogether ? ['UNIQUE (' + a.uniqueTogether + ')'] : []));
    a.children.forEach(function (c) {
      table(c.tableSql, [key, c.foreign + ' BIGINT NOT NULL REFERENCES ' + a.tableSql + ' (id) ON DELETE CASCADE'].concat(c.nested.fields.map(column), c.auditing ? dates : []));
      statements.push('CREATE INDEX ON ' + c.tableSql + ' (' + c.foreign + ')');
    });
  });
  return {
    aggregates: aggregates, statements: statements, hasEvents: hasEvents(zdl), adapters: aggregates.map(function (a) { return a.namespace + '.' + a.adapter; }),
    listeners: aggregates.filter(function (a) { return a.listeners.length; }).map(function (a) { return a.namespace + '.Listeners'; }),
    repositories: aggregates.map(function (a) { return a.namespace + '.' + a.repository; }),
  };
}

// ---------------------------------------------------------------- REST: one API for each group of operations

/** An API without a ZDL service: its operations have no command yet. */
function _tagApi(name, zdl) {
  const folder = snakeName(name);
  if (!/^[a-z][a-z0-9_]*$/.test(folder) || isReservedName(folder)) refuse('tag ' + name, 'the name is reserved in the generated project');
  valuesOf(zdl.entities).forEach(function (e) { if (snakeName(e.name) === folder) refuse('tag ' + name, 'its name is the one of an aggregate, but no operation with this tag has a ZDL method'); });
  return { folder: folder, namespace: zdlSpace(zdl).namespace + '.' + folder, api: helpers.naming.capitalize(name) + 'Api', aggregate: false, methods: [], fields: [] };
}

/**
 * The API of a group of the slot openApiByService, or null when its operations are in another API: operations without a
 * ZDL method belong to the service that has other operations with their tag.
 */
function restApi(groupKind, groupName, openapi, zdl) {
  _checkModel(zdl);
  const all = _operations(openapi);
  const owners = _owners(zdl, all);
  const service = groupKind === 'service' ? zdl.services[groupName] : null;
  const operations = all.filter(function (o) { return service ? owners[o.id] === service.name : !owners[o.id] && o.group === groupName; });
  if (!operations.length) return null;
  const model = service ? aggregate(service, zdl) : _tagApi(groupName, zdl);
  model.prefix = _prefix(openapi) || '/';
  model.fails = (service ? [model.namespace + '.' + model.error] : []).concat(['http.Answered']).join(', ');
  ['dtos', 'operations', 'entityDtos', 'inputDtos', 'nestedDtos', 'pageDtos'].forEach(function (k) { model[k] = []; });
  model.dtos.enums = listOf(model.enums);
  operations.forEach(function (o) {
    const operation = _operation(o, model.dtos);
    const zdlMethod = service ? _methodOf(service, o.id) : null;
    if (zdlMethod) _connect(operation, model.methods.filter(function (m) { return m.name === zdlMethod.name; })[0], model);
    operation.returns = operation.response ? ' -> ' + operation.response.name : '';
    operation.params = operation.pathParams.map(function (p) { return p.name + ': ' + p.type; })
      .concat(operation.query.length ? ['query: ' + operation.queryName] : [], operation.body ? ['body: ' + operation.body.name] : []).join(', ');
    model.operations.push(operation);
  });
  model.layerNeeds = model.operations.some(function (o) { return o.method; }) ? ' needs { ' + model.namespace + '.CommandNeeds }' : '';
  return model;
}

function hasRestApi(groupKind, groupName, openapi, zdl) { return !!restApi(groupKind, groupName, openapi, zdl); }

function apiFolder(groupKind, groupName, openapi, zdl) {
  const model = restApi(groupKind, groupName, openapi, zdl);
  return model ? model.folder : 'none';
}

/** What the project serves, for the files that put it together: the APIs of the contract, if there is one, and the pages. */
function project(zdl) {
  const openapi = contractOf(zdl);
  const prefix = openapi ? _prefix(openapi) : '';
  const operations = openapi ? _operations(openapi) : [];
  const owners = _owners(zdl, operations);
  const groups = [];
  operations.forEach(function (o) {
    const kind = owners[o.id] ? 'service' : 'tag';
    const name = owners[o.id] || o.group;
    if (!groups.some(function (g) { return g.kind === kind && g.name === name; })) groups.push({ kind: kind, name: name });
  });
  if (openapi && !groups.length) refuse('openapi.yml', 'it has no operations');
  const apis = groups.map(function (g) { return restApi(g.kind, g.name, openapi, zdl); });
  const names = apis.map(function (a) { return a.namespace + '.api.' + a.api; });
  const site = webSite(zdl);
  const pages = site ? site.pages : [];
  if (!openapi && !pages.length && !zdlSpace(zdl).module) refuse('project', 'it serves nothing: declare an openapi(provider) document in `apis`, or add @ui("/path") to a service');
  pages.forEach(function (w) {
    operations.forEach(function (o) {
      const path = prefix + o.path;
      if (path === w.path || path.indexOf(w.path + '/') === 0) refuse(w.model.service + ' @ui', w.path + ' is also the path of the operation ' + o.id);
    });
  });
  const mounts = apis.map(function (a, k) { return { fn: a.folder, service: names[k] }; })
    .concat(pages.map(function (w) { return { fn: w.folder + '_web', service: w.namespace + '.' + w.service }; }));
  const app = mounts.length !== 1 ? ['app.Apis.Mounted', 'app.Apis.Http.App'] : [mounts[0].service + '.Http.App'];
  const base = domain(zdl);
  return {
    testing: zdlSpace(zdl).testing, contract: zdlSpace(zdl).folder + 'openapi.yml', hasEvents: base.hasEvents, backend: base.adapters.concat(base.listeners), repositories: base.repositories,
    apis: apis, names: names, mounts: mounts, several: mounts.length > 1, rest: apis.length > 0, prefix: prefix, operations: operations.length,
    pages: pages.length > 0, home: site ? site.home : '',
    layers: mounts.map(function (m) { return m.service + '.Live'; }).concat(app, ['app.runtime.web.ProblemApp'], site ? ['app.web.WebApp'] : []),
  };
}

function severalMounts(zdl) { return project(zdl).several; }
