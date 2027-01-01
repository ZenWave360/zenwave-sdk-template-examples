// The Contract and the TypeScript of a service: its records, requests, routes and texts. Which screens there are is in framework.js,
// and the forms are in forms.js. ZDL: what the entities, inputs and commands are. OpenAPI: how to call them.

const _NUMBERS = ['Integer', 'Long', 'Short', 'BigDecimal', 'Double', 'Float'];
const _INTEGERS = ['Integer', 'Long', 'Short'];
const _NO_CONTROL = ['Map', 'Blob', 'AnyBlob', 'ImageBlob', 'JSON'];
const _MAX_ROWS = 100; // a list of Contract has a maximum: this one, when the model has none
const _MAX_PAGE = 200;

/** A text as a literal, of Contract or of TypeScript. */
function contractString(text) {
  return JSON.stringify(String(text));
}

// --- The records

/**
 * The members of a record: `id` and `version` when only the OpenAPI has them, the fields of the ZDL and the owned relationships.
 * Without the ones that this set does not support, which are in contractUnsupported.
 */
function contractMembers(typeName, zdl) {
  return _allMembers(typeName, zdl).filter(function (m) { return !m.reason; });
}

/** The fields of a type that are not in its record: [{ name, reason }]. */
function contractUnsupported(typeName, zdl) {
  return _allMembers(typeName, zdl).filter(function (m) { return m.reason; }).map(function (m) { return { name: typeName + '.' + m.name, reason: m.reason }; });
}

/** The validations of a member: { required, integer, min, max, minlength, maxlength, pattern }, only those that it has. */
function contractLimits(member) {
  const limits = {};
  if (member.required) limits.required = true;
  if (_INTEGERS.indexOf(member.type) >= 0) limits.integer = true;
  (member.isNumber ? ['min', 'max'] : ['minlength', 'maxlength']).forEach(function (n) {
    if (_limit(member, n) !== null) limits[n] = _limit(member, n);
  });
  if (member.pattern) limits.pattern = member.pattern;
  return limits;
}

/** How many rows a list has: { min, max }. */
function contractSize(member) {
  return { min: _limit(member, 'minlength') || 0, max: _limit(member, 'maxlength') || _MAX_ROWS };
}

/** One simple value of the ZDL: not an object, nor a list, nor the version. */
function contractIsScalar(member) {
  return !member.nested && !member.isArray && !member.technical;
}

function contractEnumNames(type, zdl) {
  return Object.values(zdl.enums[type].values).map(function (v) { return String(v.name); });
}

function _limit(member, name) {
  const found = member.validations ? member.validations[name] : null;
  return found ? Number(found.value) : null;
}

function _typeOf(name, zdl) {
  return zdl.entities[name] || zdl.inputs[name] || (zdl.outputs || {})[name] || null;
}

// the schema of the OpenAPI with the name of the type, or null
function _schema(name, zdl) {
  const found = Object.values(zdl.apis || {}).map(function (api) {
    const components = String(api.role) === 'provider' && api.model ? api.model.components : null;
    return components && components.schemas ? components.schemas[name] : null;
  }).filter(function (schema) { return schema; });
  return found[0] || null;
}

function _allMembers(typeName, zdl) {
  const type = _typeOf(typeName, zdl);
  const schema = _schema(typeName, zdl);
  const properties = schema && schema.properties ? schema.properties : {};
  const member = function (name, source, nested, technical) {
    const property = properties[name];
    if (schema && schema.properties && !property) {
      throw new Error(typeName + '.' + name + ' is in the ZDL and not in the OpenAPI: update the OpenAPI first');
    }
    const validations = source.validations || {};
    const own = property && property.pattern ? String(property.pattern) : null;
    return {
      name: name, type: String(source.type), validations: validations, isArray: !!source.isArray, isEnum: !!source.isEnum,
      nested: nested, technical: technical, required: !!validations.required, readOnly: !!(property && property.readOnly),
      isNumber: _NUMBERS.indexOf(String(source.type)) >= 0, isBoolean: String(source.type) === 'Boolean', control: nested ? null : String(uiControlKind(source)),
      // the ZDL parser keeps `\\s` as it is written; the OpenAPI has the pattern to use
      isKey: !!(source.options && source.options.naturalId),
      pattern: own || (validations.pattern ? String(validations.pattern.value).replace(/\\\\/g, '\\') : null),
    };
  };
  const technical = ['id', 'version'].filter(function (name) { return properties[name] && !type.fields[name]; }).map(function (name) {
    return member(name, { type: String(properties[name].type) === 'string' ? 'String' : 'Long' }, null, true);
  });
  const fields = Object.values(type.fields).map(function (f) {
    return _NO_CONTROL.indexOf(String(f.type)) >= 0 ? { name: String(f.name), reason: 'the type ' + f.type + ' is not supported' }
      : member(String(f.name), f, !f.isEnum && _typeOf(f.type, zdl) ? String(f.type) : null, false);
  });
  const owned = Array.from(type.relationships || []).filter(function (r) { return r.ownerSide && r.fieldName; }).map(function (r) {
    const options = (zdl.entities[r.otherEntityName] || {}).options || {};
    return options.aggregate || helpers.zdl.isAggregateRoot(r.otherEntityName, zdl)
      ? { name: String(r.fieldName), reason: 'a relationship to another aggregate' }
      : member(String(r.fieldName), { type: r.otherEntityName, validations: r.validations, isArray: r.isCollection }, String(r.otherEntityName), false);
  });
  return technical.concat(fields, owned);
}

/** The type in Contract of one simple value of a list. */
function contractValueType(member, zdl) {
  return _base(member, zdl, false);
}

function _base(member, zdl, isTs) {
  if (member.nested) return member.nested;
  if (member.isEnum) {
    const names = contractEnumNames(member.type, zdl).map(contractString);
    return isTs ? names.join(' | ') : 'enum<' + names.join(', ') + '>';
  }
  if (member.isNumber) return 'number';
  return member.isBoolean ? (isTs ? 'boolean' : 'bool') : 'string';
}

function _contractType(member, zdl) {
  const base = _base(member, zdl, false);
  return member.isArray ? base + '[' + contractSize(member).max + '] = []' : member.required ? base : base + '?';
}

function _tsType(member, zdl) {
  const base = _base(member, zdl, true);
  if (member.isArray) return (member.isEnum ? '(' + base + ')' : base) + '[]';
  return member.required ? base : base + ' | null';
}

// TypeScript that reads a member of an answer: an absent value is null in Contract
function _read(member) {
  const value = 'json.' + member.name;
  if (member.isArray) return '(' + value + ' ?? [])' + (member.nested ? '.map(read' + member.nested + ')' : '');
  if (member.nested) return member.required ? 'read' + member.nested + '(' + value + ')' : value + ' ? read' + member.nested + '(' + value + ') : null';
  return member.required ? value : value + ' ?? null';
}

// the names of the types and of those that they hold, which go first, once each
function _withNested(names, zdl) {
  return names.reduce(function (all, name) {
    if (all.indexOf(name) >= 0) return all;
    const nested = contractMembers(name, zdl).map(function (m) { return m.nested; }).filter(function (n) { return n && n !== name; });
    return _unique(all.concat(_withNested(nested, zdl), name));
  }, []);
}

function _unique(names) {
  return names.filter(function (n, i) { return names.indexOf(n) === i; });
}

// --- Values as text, for the views

// Contract expression with the text of a member of `owner`; enumText and numberText are in views/
function _textOf(member, owner) {
  const value = owner + '.' + member.name;
  if (member.isEnum) return 'enumText(' + (member.required ? value : value + ' ?? ""') + ')';
  if (member.isNumber) return member.required ? '`${' + value + '}`' : 'numberText(' + value + ')';
  if (member.isBoolean) return '(' + (member.required ? value : '(' + value + ' ?? false)') + ' ? "Yes" : "No")';
  return member.required ? value : '(' + value + ' ?? "")';
}

// the simple values of a record in one text
function _textOfAll(typeName, owner, zdl) {
  const texts = contractMembers(typeName, zdl).filter(contractIsScalar).map(function (m) { return _textOf(m, owner); });
  return texts.length > 0 ? '[' + texts.join(', ') + '].filter(t => t != "").join(", ")' : '';
}

// The simple values of a record, each as { name, kebab, label, text }: those of its objects too, `Box width`, and its lists of simple
// values in one text. A list of objects has a block of its own. `steps` are the objects around them
function _facts(typeName, owner, steps, zdl) {
  const all = steps.map(function (s) { return s.nested; }).concat(typeName);
  return contractMembers(typeName, zdl).filter(function (m) { return !m.technical; }).flatMap(function (m) {
    if (m.nested) return m.isArray || all.indexOf(m.nested) >= 0 ? [] : _facts(m.nested, owner, steps.concat(m), zdl);
    const names = steps.concat(m).map(function (s) { return s.name; });
    const text = function (v) {
      const value = m.isEnum ? 'enumText(x)' : m.isNumber ? '`${x}`' : m.isBoolean ? '(x ? "Yes" : "No")' : 'x';
      return m.isArray ? v + '.' + m.name + '.map(x => ' + value + ').join(", ")' : _textOf(m, v);
    };
    return [{ name: names.join('.'), kebab: names.map(function (n) { return helpers.naming.kebabCase(n); }).join('.'), label: helpers.naming.humanize(names.join(' ')), text: contractInside(steps, owner, text, '""') }];
  });
}

/** Contract expression with a value that is inside some objects of the record `owner`; `none` when one of them is absent. */
function contractInside(steps, owner, value, none) {
  const at = function (i, v) {
    if (i === steps.length) return value(v);
    const next = v + '.' + steps[i].name;
    return steps[i].required ? at(i + 1, next) : '(match ' + next + ' { case some(o' + i + ') => ' + at(i + 1, 'o' + i) + ', case none => ' + none + ' })';
  };
  return at(0, owner);
}

// how a record names itself on the screen: its first text, or #id
function _titleOf(members, owner) {
  const id = members.some(function (m) { return m.name === 'id'; }) ? '`#${' + owner + '.id ?? 0}`' : '""';
  const texts = members.filter(function (m) { return contractIsScalar(m) && m.type === 'String' && m.name !== 'id'; });
  const first = texts.filter(function (m) { return m.required; })[0] || texts[0];
  if (!first) return { field: 'id', expr: id };
  return { field: first.name, expr: first.required ? owner + '.' + first.name : '(' + owner + '.' + first.name + ' ?? ' + id + ')' };
}

function _show(member, owner) {
  const text = member.nested ? '`${' + owner + '.' + member.name + '.length}`' : _textOf(member, owner); // a list shows how many it has
  return { name: member.name, kebab: helpers.naming.kebabCase(member.name), label: helpers.naming.humanize(member.name), text: text };
}

function _uses(texts, fn) {
  return texts.some(function (t) { return t.indexOf(fn) >= 0; });
}

// the names of an import: [[name, is it used]]
function _imports(names) {
  return names.filter(function (n) { return n[1]; }).map(function (n) { return n[0]; }).join(', ');
}

// --- Commands

function _command(m, plan, ids, zdl) {
  const method = m.method;
  const returns = method.returnType && !method.returnTypeIsArray ? String(method.returnType) : null;
  const returnsRecord = returns !== null && !!_typeOf(returns, zdl);
  const Method = helpers.naming.capitalize(m.name);
  const errors = Array.from(helpers.zdl.methodErrors(method)).map(function (e) {
    return {
      name: String(e.name), one: helpers.naming.asInstanceName(e.name), label: helpers.naming.humanize(e.name), output: !!e.output, commits: !!e.commit,
      status: String(helpers.zdl.errorHttpStatus(method, String(e.name))), detailText: e.output ? _textOfAll(String(e.name), 'e', zdl) : '',
    };
  });
  const hasErrors = errors.length > 0;
  const kebab = helpers.naming.kebabCase(m.name);
  const command = {
    method: m.name, Method: Method, kebab: kebab, id: helpers.naming.kebabCase(plan.service.name) + '.' + kebab,
    action: helpers.zdl.actionName({ name: m.name }, plan.service, zdl), role: m.role, route: m.route, input: m.input, hasId: m.hasId,
    label: m.label, title: m.title, submit: m.submit, confirm: m.confirm, isDanger: m.isDanger, isDelete: m.role === 'delete', isUpdate: m.role === 'update',
    returns: returns, returnsRecord: returnsRecord, shape: returnsRecord ? returns : 'bool', returnsEntity: m.returnsAggregate,
    errors: errors, hasErrors: hasErrors, errorNames: errors.map(function (e) { return contractString(e.name); }).join(', '),
    commitTest: errors.filter(function (e) { return e.commits; }).map(function (e) { return 'reply.error == ' + contractString(e.name); }).join(' || '),
    states: m.from, guard: _guard(m.from, plan), verb: _verb(m.operation), path: String(m.operation.path), status: _status(m.operation), url: _url(m.operation, ids),
    apiParams: _declare(_usedIn(m.operation, ids)), apiArgs: _names(_usedIn(m.operation, ids)),
    draft: !m.input ? '' : (m.isAggregateInput && m.role !== 'action' ? plan.name : Method) + 'Draft',
    promise: hasErrors ? 't.' + Method + 'Reply' : returnsRecord ? 't.' + returns : 'boolean', reply: hasErrors ? Method + 'Reply' : returnsRecord ? returns : 'bool',
  };
  command.after = _after(m, plan, ids, zdl);
  return command;
}

// Contract expression: the state lets the command run
function _guard(states, plan) {
  const field = plan.statusField ? plan.entity.fields[plan.statusField] : null;
  if (states.length === 0 || !field) return 'true';
  const value = plan.instance + '.' + field.name + ((field.validations || {}).required ? '' : ' ?? ""');
  return '[' + states.map(contractString).join(', ') + '].includes(' + value + ')';
}

/**
 * Where the app goes after a command: { lands, parts, code, usesResult }. `lands` is detail, list, home or path. `code` is a Contract
 * action, empty to stay; with `usesResult` it reads what the command answered, in the variable `result`.
 */
function _after(m, plan, ids, zdl) {
  const target = m.navigation.onSuccess;
  const go = m.input ? 'replaceWith' : 'goTo'; // Back does not open again a form that was sent
  const after = function (lands, code, usesResult) { return { lands: lands, parts: target.parts, code: code, usesResult: !!usesResult }; };
  if (target.page === 'path') {
    const values = Array.from(target.parts).map(function (part) { return part.text ? String(part.text) : _urlValue(part, plan, ids, zdl); });
    return after('path', go + '(`' + values.join('') + '`)', Array.from(target.parts).some(function (part) { return part.from === 'result'; }));
  }
  if (target.page === 'details' && !m.hasId) {
    const key = _keyOf(contractMembers(String(plan.entity.name), zdl), 'result', ids);
    if (!key) throw new Error('@ui of ' + plan.service.name + ': ' + plan.entity.name + ' does not have its key, and ' + m.name + ' goes to its detail');
    return after('detail', go + '(' + _pathTo(plan.get, plan, ids, key) + ')', true);
  }
  if (target.page === 'details' || (target.page === null && m.hasId && m.role !== 'delete')) {
    return after('detail', m.input ? 'goBack()' : ''); // the form goes back to it, and a button is already there
  }
  if (m.role === 'create') {
    return after(target.page === 'list' ? 'list' : 'home', 'goBack()'); // what is before it in the routes
  }
  return after(target.page === 'list' ? 'list' : 'home', go + '(' + (target.page === 'list' ? _pathTo(plan.list, plan, ids, []) : 'path("home")') + ')');
}

// a value in a URL of Contract: the id of the screen, or a field of what the command answered
function _urlValue(part, plan, ids, zdl) {
  if (part.from === 'key' || part.from === 'base') return _inUrl(ids.all.filter(function (p) { return p.name === part.param; })[0]);
  const member = contractMembers(String(plan.entity.name), zdl).filter(function (m) { return m.name === part.param; })[0];
  if (!member || member.nested || member.isArray) {
    throw new Error('@ui onSuccess: {' + part.param + '} is not a simple value of ' + plan.entity.name);
  }
  const value = 'result.' + member.name;
  if (member.isNumber) return '${' + value + (member.required ? '' : ' ?? 0') + '}';
  return member.isBoolean ? '${' + value + (member.required ? '' : ' ?? false') + '}' : '${encodeURIComponent(' + value + (member.required ? '' : ' ?? ""') + ')}';
}

// --- Requests

function _verb(operation) {
  return String(operation.httpMethod).toUpperCase();
}

function _status(operation) {
  return Object.keys(operation.responses || {}).filter(function (s) { return s.charAt(0) === '2'; })[0] || '200';
}

function _jsonSchema(holder) {
  const content = holder ? holder.content : null;
  const json = content ? content['application/json'] : null;
  return json ? json.schema || null : null;
}

// --- What is in the URLs: the variables of @ui and the key

// { base, key, all }, each a list of { name, isText, type, route, none }; `none` is the value of the key before there is one
function _ids(plan, zdl) {
  const id = ((_schema(String(plan.entity.name), zdl) || {}).properties || {}).id;
  const param = function (name, isText) {
    return { name: name, isText: isText, type: isText ? 'string' : 'number', route: isText ? 'string' : 'uint', none: isText ? '""' : '0' };
  };
  const base = plan.pathVars.map(function (name) { return param(name, true); });
  const key = plan.key.map(function (k) { return param(k.name, k.type ? _INTEGERS.indexOf(String(k.type)) < 0 : !!id && String(id.type) === 'string'); });
  return { base: base, key: key, all: base.concat(key) };
}

function _declare(params) {
  return params.map(function (p) { return p.name + ': ' + p.type; }).join(', ');
}

function _names(params) {
  return params.map(function (p) { return p.name; }).join(', ');
}

function _inUrl(param) {
  return param.isText ? '${encodeURIComponent(' + param.name + ')}' : '${' + param.name + '}';
}

// The params that are in the path of an operation, in the order of the path. Those of @ui have the same name there; the others are the
// key, in order: the OpenAPI can say `{customerId}`
function _usedIn(operation, ids) {
  let next = 0;
  return (String(operation.path).match(/\{[^}]+\}/g) || []).map(function (v) {
    return ids.base.filter(function (p) { return p.name === v.slice(1, -1); })[0] || ids.key[next++];
  });
}

// the URL of an operation as a TypeScript template
function _url(operation, ids) {
  const used = _usedIn(operation, ids);
  let next = 0;
  return '`' + String(operation.path).replace(/\{[^}]+\}/g, function () { return _inUrl(used[next++]); }) + '`';
}

// Contract expressions with the key of a record, or null when it does not have it
function _keyOf(members, owner, ids) {
  const found = ids.key.map(function (k) { return members.filter(function (m) { return m.name === k.name; })[0]; });
  return found.every(function (m) { return m; }) ? found.map(function (m, i) { return owner + '.' + m.name + (m.required ? '' : ' ?? ' + ids.key[i].none); }) : null;
}

// Contract expression with the URL of a screen: path("courtDetail", club, court.id ?? 0)
function _pathTo(m, plan, ids, key) {
  return 'path(' + [contractString(contractRoute(m, plan))].concat(ids.base.map(function (p) { return p.name; }), key).join(', ') + ')';
}

// --- The list

function _list(plan, ids, zdl) {
  const page = uiPage('list', plan);
  const method = plan.list;
  const operation = method.operation;
  const members = contractMembers(page.row.type, zdl);
  const row = page.row.name;
  const key = _keyOf(members, row, ids); // an output can be without it: its rows have no link and no delete
  const member = function (name) { return members.filter(function (m) { return m.name === name; })[0]; };
  const title = _titleOf(members, row);
  const names = Array.from(page.row.columns).map(function (f) { return String(f.name); }).concat(page.row.statusField || []);
  const columns = _unique(names).filter(function (n) { return n !== title.field && member(n); }).map(function (n) { return _show(member(n), row); });
  const texts = columns.map(function (c) { return c.text; });
  const criteria = Array.from(page.criteria).map(function (item) { return _criterion(item, method.input, zdl); });
  const selects = criteria.filter(function (c) { return c.isSelect; });
  const queryNames = Array.from(operation.parameters || []).filter(function (q) { return String(q['in']) === 'query'; }).map(function (q) { return String(q.name); });
  const size = ['limit', 'size', 'pageSize'].filter(function (n) { return queryNames.indexOf(n) >= 0; })[0] || '';
  const isPaged = queryNames.indexOf('page') >= 0;
  const inBody = criteria.length > 0 && !!_jsonSchema(operation.requestBody);
  const query = (isPaged ? ['page'] : []).concat(isPaged && size ? size + ': http.PAGE_SIZE' : [],
    inBody ? [] : criteria.map(function (c) { return c.name + ': ' + c.send; }));
  // the delete of a row; one that the server can refuse is only on the detail, where there is room to say why
  const remove = plan.actions.filter(function (a) { return key && a.role === 'delete' && helpers.zdl.methodErrors(a.method).length === 0; })[0];
  const removes = remove ? _command(remove, plan, ids, zdl) : null;
  const keyArgs = function (params) { return params.map(function (p) { return ids.base.indexOf(p) >= 0 ? p.name : key[ids.key.indexOf(p)]; }).join(', '); };
  return {
    method: method.name, title: page.title, row: page.row.type, one: row, pageType: page.row.type + 'Page', criteriaType: method.input, max: _MAX_PAGE,
    removeArgs: remove ? keyArgs(_usedIn(remove.operation, ids)) : '', url: _url(operation, ids), apiParams: _declare(_usedIn(operation, ids)), apiArgs: _names(_usedIn(operation, ids)),
    hasKey: !!key, key: key ? key.map(function (k) { return '${' + k + '}'; }).join('/') : '${i}', detailPath: plan.get && key ? _pathTo(plan.get, plan, ids, key) : '', name: title, nameLabel: helpers.naming.humanize(title.field), nameKebab: helpers.naming.kebabCase(title.field),
    links: !!plan.get && !!key, columns: columns, criteria: criteria, hasCriteria: criteria.length > 0, selects: selects,
    verb: _verb(operation), path: String(operation.path), status: _status(operation), isArray: String((_jsonSchema((operation.responses || {})[_status(operation)]) || {}).type) === 'array',
    isPaged: isPaged, sizeParam: size, inBody: inBody, query: query.length > 0 ? '{ ' + query.join(', ') + ' }' : '', remove: removes,
    types: contractTypeNames([page.row.type, page.row.type + 'Page'].concat(criteria.length > 0 ? method.input : []), removes ? [removes] : []), showsEnums: _uses(texts, 'enumText('),
    imports: _imports([
      ['Card', true], ['Control', criteria.length > 0 || (removes && removes.confirm)], ['Danger', removes], ['ListHeader', true], ['Page', true], ['Pager', true],
      ['Primary', plan.creates.length > 0], ['Problem', true], ['SearchField', criteria.length > selects.length], ['SelectField', selects.length > 0],
      ['numberText', _uses(texts, 'numberText(')],
    ]),
  };
}

function _criterion(item, criteriaType, zdl) {
  const m = contractMembers(criteriaType, zdl).filter(function (o) { return o.name === String(item.name); })[0];
  const values = m.isEnum ? contractEnumNames(m.type, zdl) : m.isBoolean ? ['true', 'false'] : [];
  const value = 'criteria.' + m.name;
  return {
    name: m.name, Name: helpers.naming.capitalize(m.name), kebab: helpers.naming.kebabCase(m.name), label: helpers.naming.humanize(m.name), member: m,
    isSelect: values.length > 0, values: values.map(contractString).join(', '),
    send: m.isNumber ? 'http.numberOf(' + value + ')' : m.isBoolean ? value + ' === "" ? null : ' + value + ' === "true"' : value,
  };
}

// --- The detail

function _detail(plan, commands, ids, zdl) {
  const members = contractMembers(String(plan.entity.name), zdl);
  const title = _titleOf(members, plan.instance);
  const fields = _facts(String(plan.entity.name), plan.instance, [], zdl).filter(function (f) { return f.name !== title.field; });
  const rows = members.filter(function (m) { return m.nested && m.isArray; }).map(function (m) {
    return { name: m.name, kebab: helpers.naming.kebabCase(m.name), label: helpers.naming.humanize(m.name), text: _textOfAll(m.nested, 'item', zdl) };
  });
  const key = _keyOf(members, plan.instance, ids) || _names(ids.key);
  const links = plan.commands.filter(function (m) { return m.hasId && m.input; }).map(function (m) { // open a form from the detail
    return Object.assign({ open: _pathTo(m, plan, ids, [].concat(key)) }, commands.filter(function (c) { return c.method === m.name; })[0]);
  });
  const buttons = commands.filter(function (c) { return c.hasId && !c.input; }); // pressed on the detail
  const errors = buttons.flatMap(function (c) { return c.errors; });
  const texts = fields.concat(rows).map(function (f) { return f.text; }).concat(errors.map(function (e) { return e.detailText; }));
  const asks = buttons.some(function (c) { return c.confirm; });
  return {
    method: plan.get.name, label: plan.get.title, url: _url(plan.get.operation, ids), apiParams: _declare(_usedIn(plan.get.operation, ids)), apiArgs: _names(_usedIn(plan.get.operation, ids)), verb: _verb(plan.get.operation), path: String(plan.get.operation.path),
    title: title, fields: fields, rows: rows, isEmpty: fields.length + rows.length === 0, links: links, buttons: buttons, hasButtons: links.length + buttons.length > 0,
    types: contractTypeNames([String(plan.entity.name)], buttons), errorTypes: contractErrorTypes(buttons),
    showsEnums: _uses(texts, 'enumText('),
    imports: _imports([
      ['Card', true], ['Control', asks || buttons.some(function (c) { return !c.isDanger; })], ['Danger', buttons.some(function (c) { return c.isDanger; })], ['Fact', fields.length > 0],
      ['Page', true], ['Primary', links.length > 0 || buttons.some(function (c) { return c.confirm && !c.isDanger; })], ['Problem', true], ['Refusal', errors.length > 0],
      ['numberText', _uses(texts, 'numberText(')],
    ]),
  };
}

/** What a file with these commands imports from the types: what they answer, and the data of their errors. */
function contractTypeNames(names, commands) {
  const replies = commands.filter(function (c) { return c.reply !== 'bool'; }).map(function (c) { return c.reply; });
  return _unique(names.concat(replies, _errorNames(commands))).join(', ');
}

/** The records with the data of the errors of these commands, for an import. */
function contractErrorTypes(commands) {
  return _unique(_errorNames(commands)).join(', ');
}

function _errorNames(commands) {
  return commands.flatMap(function (c) { return c.errors; }).filter(function (e) { return e.output; }).map(function (e) { return e.name; });
}

// --- Routes

/** The name of the route of a method: `customerList`, `customerDetail`, or the method that the form sends. */
function contractRoute(m, plan) {
  const one = helpers.naming.asInstanceName(plan.name);
  return m.role === 'list' ? one + 'List' : m.role === 'get' ? one + 'Detail' : m.name;
}

// each route under the screen that Back goes to: [{ indent, name, path, page, end }]
function _routes(plan, criteria, ids) {
  const top = plan.list ? '    ' : '  '; // under home, and under the list
  const route = function (m, indent, page) {
    const path = contractString((plan.path + m.route).replace(/\{([^}]+)\}/g, function (v, name) { return ':' + name + ': ' + ids.all.filter(function (p) { return p.name === name; })[0].route; }));
    const query = criteria.map(function (c) { return c.name + ': string = ""'; }).concat('page: uint = 0', 'view: string = "table"').join(' & ');
    return { indent: indent, name: contractRoute(m, plan), path: m.role === 'list' ? path + ' ?' + query : path, page: page };
  };
  const form = function (indent) { return function (m) { return route(m, indent, helpers.naming.capitalize(m.name) + 'Page'); }; };
  const routes = [].concat(
    plan.list ? route(plan.list, '  ', plan.name + 'ListPage') : [], plan.creates.map(form(top)), plan.get ? route(plan.get, top, plan.name + 'DetailPage') : [],
    plan.commands.filter(function (m) { return m.hasId && m.input; }).map(form(top + '  ')));
  const paths = routes.map(function (r) { return r.path; });
  paths.forEach(function (path, i) {
    if (paths.indexOf(path) !== i) {
      throw new Error('@ui of ' + plan.service.name + ': ' + routes[paths.indexOf(path)].name + ' and ' + routes[i].name + ' have the same path ' + path + ', see uiRoute');
    }
  });
  // a route with others under it ends with a colon
  return routes.map(function (r, i) { return Object.assign({ end: routes[i + 1] && routes[i + 1].indent.length > r.indent.length ? ':' : '' }, r); });
}

// --- All the code of a service

/** What the templates write of a service: names, types, commands, list, detail, forms and routes. `plan` comes from uiPlan. */
function contractPlan(plan, zdl) {
  const entity = String(plan.entity.name);
  const ids = _ids(plan, zdl);
  const commands = plan.commands.map(function (m) { return _command(m, plan, ids, zdl); });
  const list = plan.list ? _list(plan, ids, zdl) : null;
  const detail = plan.get ? _detail(plan, commands, ids, zdl) : null;
  const forms = plan.pages.filter(function (page) { return page.form; }).map(function (page) { return contractFormCode(page, plan, commands, zdl); });
  const types = _withNested(_unique([entity].concat(list ? list.row : [], commands.flatMap(function (c) {
    return (c.returnsRecord ? [c.returns] : []).concat(c.errors.filter(function (e) { return e.output; }).map(function (e) { return e.name; }));
  }), forms.flatMap(function (f) { return f.rows.map(function (r) { return r.from; }).filter(function (n) { return n; }); }))), zdl); // a row keeps the record that was read
  const formPages = forms.flatMap(function (f) { return f.commands.map(function (c) { return { c: c, f: f }; }); });
  const unsupported = types.concat(list && list.criteriaType ? list.criteriaType : []).flatMap(function (name) { return contractUnsupported(name, zdl); });
  return {
    name: plan.name, file: plan.file, entity: entity, one: plan.instance, label: plan.label, labelMany: plan.labelMany, path: plan.path, formId: helpers.naming.kebabCase(plan.service.name),
    listRoute: plan.list ? contractRoute(plan.list, plan) : '', params: _paramsCode(ids), listPath: plan.list ? _pathTo(plan.list, plan, ids, []) : '', listArgs: plan.list ? _pathTo(plan.list, plan, ids, []).slice(5, -1) : '', detailRoute: plan.get ? contractRoute(plan.get, plan) : '',
    title: plan.list ? plan.list.title : helpers.naming.humanize(plan.name),
    lifecycle: _lifecycle(plan, zdl), ids: ids, commands: commands,
    creates: plan.creates.map(function (m) { return Object.assign({ open: _pathTo(m, plan, ids, []) }, commands.filter(function (c) { return c.method === m.name; })[0]); }),
    replies: commands.filter(function (c) { return c.hasErrors; }), list: list, detail: detail, forms: forms, drafts: contractDrafts(forms), formPages: formPages,
    types: types.map(function (name) {
      return { name: name, fields: contractMembers(name, zdl).map(function (m) { return { name: m.name, contract: _contractType(m, zdl), ts: _tsType(m, zdl), read: _read(m) }; }) };
    }),
    pageNames: [].concat(list ? plan.name + 'ListPage' : [], detail ? plan.name + 'DetailPage' : [], formPages.map(function (p) { return p.c.Method + 'Page'; })).join(', '),
    routes: _routes(plan, list ? list.criteria : [], ids), rules: rulesOfPlan(plan, zdl),
    skipped: _onceByName(plan.skipped.concat(unsupported, forms.flatMap(function (f) { return f.skipped; }))),
  };
}

// The params of the components, as Contract: `base` are the variables of @ui, `all` the key too, `isNew` a screen without a key yet.
// `declare` ends with a comma when there is something, to go before others
function _paramsCode(ids) {
  const code = function (params, value) {
    const declare = _declare(params);
    const pass = params.map(function (p) { return p.name + '=' + value(p); }).join(', ');
    return { declare: declare, pass: pass, declareFirst: declare && declare + ', ', passFirst: pass && pass + ', ', names: params.map(function (p) { return p.name; }) };
  };
  const same = function (p) { return p.name; };
  return { base: code(ids.base, same), all: code(ids.all, same), isNew: code(ids.all, function (p) { return ids.base.indexOf(p) >= 0 ? p.name : p.none; }) };
}

function _onceByName(items) {
  const names = items.map(function (i) { return String(i.name); });
  return items.filter(function (item, i) { return names.indexOf(String(item.name)) === i; });
}

// the values of the field that the transitions change, and the first one
function _lifecycle(plan, zdl) {
  const field = plan.statusField ? plan.entity.fields[plan.statusField] : null;
  return field && field.isEnum ? { field: plan.statusField, values: contractEnumNames(field.type, zdl), initial: String(plan.entity.options.lifecycle.initial) } : null;
}

/** The code of every service. */
function contractPlans(zdl) {
  return uiPlans(zdl).map(function (plan) { return contractPlan(plan, zdl); });
}

/**
 * The same, in the order of their routes: first those with variables in their path. `/my-bookings/:id` has the shape of `/:club/desk`, and
 * Contract takes the first route of a shape.
 */
function contractRoutedPlans(zdl) {
  const plans = contractPlans(zdl);
  const hasBase = function (p) { return p.ids.base.length > 0; };
  return plans.filter(hasBase).concat(plans.filter(function (p) { return !hasBase(p); }));
}

/** The form of a screen, form or command, with `p`, the code of its service. */
function contractForm(page, zdl) {
  const p = contractPlan(page.plan, zdl);
  return Object.assign({ p: p }, p.forms.filter(function (f) { return f.file === String(page.file); })[0]);
}

/** The links of the first screen: [{ title, route, id }]. */
function contractMenu(zdl) {
  return uiMenu(zdl).map(function (link) {
    const isList = link.method.role === 'list';
    return { title: link.title, route: contractRoute(link.method, link.plan), id: 'home.' + (isList ? link.plan.file : helpers.naming.kebabCase(link.method.name)) };
  });
}

// --- The whole app

function contractAppTitle(zdl) {
  return String((zdl.config || {}).title || 'ZenWave app');
}

function contractAppId(zdl) {
  return String((zdl.config || {}).basePackage || 'io.example.app').replace(/[^A-Za-z0-9.]/g, '');
}

/** The values of the enums, once each, with their first text: [{ name, label }]. */
function contractEnumValues(zdl) {
  return _onceByName(Object.values(zdl.enums || {}).flatMap(function (e) { return Object.values(e.values); }).map(function (v) {
    return { name: String(v.name), label: helpers.naming.capitalize(String(v.name).toLowerCase().replace(/_/g, ' ')) };
  }));
}
