// The TypeScript code of a value of the model: its type in the domain, its checks, and how it goes to a row of Prisma and back.
// A value inside a nested type is stored as JSON, as it is in the domain.

const _TS_TYPES = {
  String: 'string', TextBlob: 'string', LocalDate: 'string', BigDecimal: 'string',
  Integer: 'number', Long: 'number', Float: 'number', Double: 'number',
  Boolean: 'boolean', Blob: 'Buffer', AnyBlob: 'Buffer', ImageBlob: 'Buffer',
};

/** TypeScript type of a standard type of the ZDL, or null. */
function tsPrimitive(type) {
  return _TS_TYPES[type] || null;
}

/** True for a value of a nested type, or several of them: a JSON column. */
function isNested(field) {
  return !!field.isEntity || !!(field.options && field.options.json);
}

/** TypeScript type of a field, as if it had a value. */
function tsType(field) {
  return (field.isEnum || field.isEntity ? field.type : _TS_TYPES[field.type] || 'unknown') + (field.isArray ? '[]' : '');
}

/** The same, with `| null` when it may have none: a text is then '', and an array of values is empty. */
function tsValueType(field) {
  const isNever = !isNested(field) && (_isRequired(field) || field.type === 'String' || field.isArray);
  return tsType(field) + (isNever ? '' : ' | null');
}

/** The value for the database: `toDbDate(input.startDate)`. */
function toRow(field, source) {
  const value = source + '.' + field.name;
  if (isNested(field)) return 'toJson(' + value + ')';
  return field.type === 'LocalDate' && !field.isArray ? _orNull(field, value, 'toDbDate(' + value + ')') : value;
}

/** The value of a row in the domain. */
function fromRow(field) {
  const value = 'row.' + field.name;
  if (isNested(field)) {
    const read = 'read' + field.type;
    const path = ", '" + field.name + "')";
    return field.isArray ? 'readItems(' + value + ', ' + read + path : value + ' == null ? null : ' + read + '(' + value + path;
  }
  if (field.isArray) return field.type === 'Long' ? value + '.map(Number)' : value;
  if (field.type === 'BigDecimal') return _orNull(field, value, value + '.toString()');
  if (field.type === 'Long') return _orNull(field, value, 'Number(' + value + ')');
  if (field.type === 'LocalDate') return _orNull(field, value, 'fromDbDate(' + value + ')');
  return field.type === 'String' && !_isRequired(field) ? value + " ?? ''" : value;
}

/** True if some of these types, `[{ fields }]`, have a date: a DATE column. */
function hasDates(types) {
  return Array.from(types).some(function (t) { return Object.values(t.fields).some(function (f) { return f.type === 'LocalDate' && !f.isArray; }); });
}

/** The value of a member of a JSON object: what is not of its type is an error that names it. */
function fromJson(field) {
  const value = 'item.' + field.name;
  const path = ', `${path}.' + field.name + '`)';
  if (field.isEntity) {
    return (field.isArray ? 'readItems(' : value + ' == null ? null : read' + field.type + '(') + value + (field.isArray ? ', read' + field.type : '') + path;
  }
  const guard = 'is' + (field.isEnum ? field.type : helpers.naming.capitalize(_TS_TYPES[field.type] || 'object'));
  return (_isRequired(field) ? 'readValue(' : 'readOptional(') + value + ', ' + guard + path + (field.type === 'String' && !_isRequired(field) ? " ?? ''" : '');
}

/** The statement that checks a field of the domain, or null for none. `path` is the code of its path: `'name'`. */
function checkStatement(field, source, path, zdl) {
  const value = source + '.' + field.name;
  const call = function (name, more) { return name + '(issues, ' + path + ', ' + value + (more ? ', ' + more : '') + ');'; };
  const v = field.validations || {};
  if (field.isArray) {
    const items = { min: _limit(v.minlength), max: _limit(v.maxlength) };
    if (isNested(field)) return call('checkItems', _options(items) + ', check' + field.type);
    return v.minlength || v.maxlength ? call('checkSize', _options(items)) : null;
  }
  if (isNested(field)) {
    return call('checkObject', _isRequired(field) + ', check' + field.type);
  }
  const required = { required: _isRequired(field) };
  const range = { min: _limit(v.min), max: _limit(v.max) };
  if (field.isEnum) return call('checkEnum', 'is' + field.type + ", '" + enumNames(field.type, zdl) + "', " + _isRequired(field));
  if (field.type === 'LocalDate') return call('checkDate', String(_isRequired(field)));
  if (field.type === 'BigDecimal') return call('checkDecimal', _options(Object.assign(required, range)));
  if (_TS_TYPES[field.type] === 'number') {
    const isInteger = field.type === 'Integer' || field.type === 'Long';
    return call('checkNumber', _options(Object.assign(required, isInteger ? { integer: true } : {}, range)));
  }
  if (_TS_TYPES[field.type] !== 'string') return null;
  const pattern = v.pattern ? "new RegExp('" + v.pattern.value + "')" : null;
  return call('checkText', _options(Object.assign(required, { minLength: _limit(v.minlength), maxLength: _limit(v.maxlength), pattern: pattern })));
}

/** The statements that check some fields. `prefix` is the code before the name of each one: `${path}.` */
function checkStatements(fields, source, prefix, zdl) {
  return Object.values(fields).map(function (field) {
    const path = prefix ? '`' + prefix + field.name + '`' : "'" + field.name + "'";
    return checkStatement(field, source, path, zdl);
  }).filter(Boolean);
}

/** The functions of domain/checks.ts that an aggregate file calls, given all that it checks: `[{ fields }]`, and what it owns. */
function checkImports(types, rows, zdl) {
  const code = Array.from(types).flatMap(function (type) { return checkStatements(type.fields, '', '', zdl); });
  const names = code.map(function (statement) { return statement.replace(/\(.*$/, ''); }).concat(rows.length > 0 ? 'checkItems' : []);
  return names.filter(function (name, i) { return names.indexOf(name) === i; }).sort();
}

/** The limits of a collection as options: `{ min: 1, max: 5 }`. */
function itemLimits(validations) {
  return _options({ min: _limit(validations.minlength), max: _limit(validations.maxlength) });
}

/** The names of an enum as a text: `OPEN, PAUSED or CLOSED`. */
function enumNames(type, zdl) {
  const names = Object.values(zdl.enums[type].values).map(function (v) { return v.name; });
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' or ' + names[names.length - 1] : names.join('');
}

// --- Private

function _isRequired(field) {
  return !!(field.validations && field.validations.required);
}

function _orNull(field, value, code) {
  return _isRequired(field) ? code : value + ' == null ? null : ' + code;
}

function _limit(validation) {
  return validation ? String(validation.value) : null;
}

// `{ required: true, max: 5 }`, without what is null or false
function _options(options) {
  const parts = Object.keys(options).filter(function (k) { return options[k]; }).map(function (k) { return k + ': ' + options[k]; });
  return parts.length > 0 ? '{ ' + parts.join(', ') + ' }' : '{}';
}
