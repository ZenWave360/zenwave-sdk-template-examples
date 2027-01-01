// The plan of a @ui service for a single-page app: its types, requests, screens and forms.
// ZDL: what the entities, inputs and commands are. OpenAPI: how to call them. A method with no operation has no screen.
// Also uses the private functions of ../springmvc/helpers/ui.js (names, rules), loaded before this file.

const _NUMBERS = ['Integer', 'Long', 'Short', 'BigDecimal', 'Double', 'Float'];
const _INTEGERS = ['Integer', 'Long', 'Short'];
const _NO_CONTROL = ['Map', 'Blob', 'AnyBlob', 'ImageBlob', 'JSON'];
const _MAX_ROWS = 100; // a list of Contract has a maximum: this one, when the model has none
const _MAX_PAGE = 200;

function _quote(text) {
  return JSON.stringify(String(text));
}

function _limit(field, name) {
  const found = field.validations ? field.validations[name] : null;
  return found ? Number(found.value) : null;
}

function _enumNames(type, zdl) {
  return Object.values(zdl.enums[type].values).map(function (v) { return String(v.name); });
}

function _isAggregate(entity) {
  return !!(entity && entity.options && entity.options.aggregate);
}

// --- OpenAPI

function _jsonSchema(holder) {
  const content = holder ? holder.content : null;
  const json = content ? content['application/json'] : null;
  return json ? json.schema || null : null;
}

// { operationId: { verb, path, status, pathParams, query, body } } of the APIs that the model provides
function _operations(zdl) {
  const found = {};
  Object.values(zdl.apis || {}).forEach(function (api) {
    if (String(api.role) !== 'provider' || !api.model || !api.model.paths) return;
    Object.keys(api.model.paths).forEach(function (path) {
      const item = api.model.paths[path];
      ['get', 'post', 'put', 'patch', 'delete'].forEach(function (verb) {
        const op = item[verb];
        if (!op || !op.operationId) return;
        const params = Array.from(item.parameters || []).concat(Array.from(op.parameters || []));
        const status = Object.keys(op.responses || {}).filter(function (s) { return s.charAt(0) === '2'; })[0] || '200';
        found[String(op.operationId)] = {
          verb: verb.toUpperCase(), path: String(path), status: status,
          pathParams: params.filter(function (q) { return q['in'] === 'path'; }).map(function (q) { return String(q.name); }),
          query: params.filter(function (q) { return q['in'] === 'query'; }).map(function (q) { return String(q.name); }),
          body: _jsonSchema(op.requestBody),
          isArray: String((_jsonSchema((op.responses || {})[status]) || {}).type) === 'array',
        };
      });
    });
  });
  return found;
}

function _schema(name, zdl) {
  const apis = Object.values(zdl.apis || {}).filter(function (api) { return String(api.role) === 'provider' && api.model; });
  for (let i = 0; i < apis.length; i++) {
    const schemas = apis[i].model.components ? apis[i].model.components.schemas : null;
    if (schemas && schemas[name]) return schemas[name];
  }
  return null;
}

// --- Types: the records of Contract and of TypeScript

// The members of a record: `id` and `version` when only the OpenAPI has them, the ZDL fields and the owned relationships.
function _members(typeName, zdl, skipped) {
  const type = zdl.entities[typeName] || zdl.inputs[typeName] || (zdl.outputs || {})[typeName];
  const schema = _schema(typeName, zdl);
  const properties = schema && schema.properties ? schema.properties : {};
  const members = [];
  const add = function (name, source, nested, technical) {
    const property = properties[name];
    if (schema && schema.properties && !property) {
      throw new Error(typeName + '.' + name + ' is in the ZDL and not in the OpenAPI: update the OpenAPI first');
    }
    const validations = source.validations || {};
    const member = {
      name: name, type: String(source.type), validations: validations, isArray: !!source.isArray, isEnum: !!source.isEnum,
      nested: nested, technical: technical, required: !!validations.required, readOnly: !!(property && property.readOnly),
      pattern: property && property.pattern ? String(property.pattern) : null,
    };
    member.isNumber = _NUMBERS.indexOf(member.type) >= 0;
    member.isBoolean = member.type === 'Boolean';
    // the ZDL parser keeps `\\s` as it is written; the OpenAPI has the pattern to use
    if (!member.pattern && validations.pattern) member.pattern = String(validations.pattern.value).replace(/\\\\/g, '\\');
    members.push(member);
  };
  ['id', 'version'].forEach(function (name) {
    if (properties[name] && !type.fields[name]) {
      add(name, { type: String(properties[name].type) === 'string' ? 'String' : 'Long' }, null, true);
    }
  });
  Object.values(type.fields).forEach(function (f) {
    if (_NO_CONTROL.indexOf(String(f.type)) >= 0) {
      skipped.push({ name: typeName + '.' + f.name, reason: 'the type ' + f.type + ' is not supported' });
      return;
    }
    add(String(f.name), f, _nested(f, zdl) ? String(f.type) : null, false);
  });
  Array.from(type.relationships || []).forEach(function (r) {
    if (!r.ownerSide || !r.fieldName) return;
    if (_isAggregate(zdl.entities[r.otherEntityName])) {
      skipped.push({ name: typeName + '.' + r.fieldName, reason: 'a relationship to another aggregate' });
      return;
    }
    add(String(r.fieldName), { type: r.otherEntityName, validations: r.validations, isArray: r.isCollection }, String(r.otherEntityName), false);
  });
  return members;
}

function _base(member, zdl, lang) {
  if (member.nested) return member.nested;
  if (member.isEnum) {
    const names = _enumNames(member.type, zdl).map(_quote);
    return lang === 'ts' ? names.join(' | ') : 'enum<' + names.join(', ') + '>';
  }
  if (member.isNumber) return 'number';
  return member.isBoolean ? (lang === 'ts' ? 'boolean' : 'bool') : 'string';
}

function _maxOf(member) {
  return _limit(member, 'maxlength') || _MAX_ROWS;
}

function _contractType(member, zdl) {
  const base = _base(member, zdl, 'contract');
  return member.isArray ? base + '[' + _maxOf(member) + '] = []' : member.required ? base : base + '?';
}

function _tsType(member, zdl) {
  const base = _base(member, zdl, 'ts');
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

// adds the record of a type, after the records it holds
function _addType(name, types, zdl, skipped) {
  if (types.some(function (t) { return t.name === name; })) return;
  const members = _members(name, zdl, skipped);
  members.forEach(function (m) { if (m.nested && m.nested !== name) _addType(m.nested, types, zdl, skipped); });
  types.push({
    name: name, members: members,
    fields: members.map(function (m) { return { name: m.name, contract: _contractType(m, zdl), ts: _tsType(m, zdl), read: _read(m) }; }),
  });
}

// --- Values as text, for the views

function _isScalar(member) {
  return !member.nested && !member.isArray && !member.technical;
}

// Contract expression with the text of a member of `owner`; enumText and numberText are in views/
function _textOf(member, owner) {
  const value = owner + '.' + member.name;
  if (member.isEnum) return 'enumText(' + (member.required ? value : value + ' ?? ""') + ')';
  if (member.isNumber) return member.required ? '`${' + value + '}`' : 'numberText(' + value + ')';
  if (member.isBoolean) return '(' + (member.required ? value : '(' + value + ' ?? false)') + ' ? "Yes" : "No")';
  return member.required ? value : '(' + value + ' ?? "")';
}

// how a record names itself on the screen: its first text, or #id
function _titleOf(members, owner) {
  const id = members.some(function (m) { return m.name === 'id'; }) ? '`#${' + owner + '.id ?? 0}`' : '""';
  const texts = members.filter(function (m) { return _isScalar(m) && m.type === 'String' && m.name !== 'id'; });
  const first = texts.filter(function (m) { return m.required; })[0] || texts[0];
  if (!first) return { field: 'id', expr: id };
  return { field: first.name, expr: first.required ? owner + '.' + first.name : '(' + owner + '.' + first.name + ' ?? ' + id + ')' };
}

function _uses(items, fn) {
  return items.some(function (i) { return String(i.text || i.detailText || '').indexOf(fn) >= 0; });
}

function _show(member, owner) {
  return { name: member.name, kebab: _kebab(member.name), label: _capital(_words(member.name)), text: _textOf(member, owner) };
}

// --- Forms

function _kindOf(member) {
  if (member.isEnum) return 'select';
  if (member.isBoolean) return 'checkbox';
  if (member.isNumber) return 'number';
  return member.type === 'LocalDate' ? 'date' : 'text';
}

// Contract expression with the draft value (text, or bool for a checkbox) of a member of `v`
function _draftOf(member) {
  const v = 'v.' + member.name;
  if (member.isBoolean) return member.required ? v : v + ' ?? false';
  if (member.isNumber) return member.required ? '`${' + v + '}`' : 'match ' + v + ' { case some(n) => `${n}`, case none => "" }';
  return member.required ? v : v + ' ?? ""';
}

// the validations of a member that the form checks: { required, integer, min, max, minlength, maxlength, pattern }
function _limitsOf(member) {
  const limits = {};
  if (member.required) limits.required = true;
  if (_INTEGERS.indexOf(member.type) >= 0) limits.integer = true;
  (member.isNumber ? ['min', 'max'] : ['minlength', 'maxlength']).forEach(function (n) {
    if (_limit(member, n) !== null) limits[n] = _limit(member, n);
  });
  if (member.pattern) limits.pattern = member.pattern;
  return limits;
}

// the check of a control in TypeScript: { check, rules }, see runtime/behavior/rules.ts
function _checkOf(member) {
  const limits = _limitsOf(member);
  const names = Object.keys(limits);
  if (member.isBoolean || (names.length === 0 && !member.isNumber)) return null;
  const rules = names.map(function (n) { return n + ': ' + (n === 'pattern' ? 'new RegExp(' + _quote(limits.pattern) + ')' : limits[n]); });
  return { check: member.isNumber ? 'number' : 'text', rules: names.length ? '{ ' + rules.join(', ') + ' }' : '{}' };
}

// A draft holds what the user typed: every value is text, but a checkbox. TypeScript checks it and makes the body.
function _control(member, zdl) {
  const kind = _kindOf(member);
  const names = member.isEnum ? _enumNames(member.type, zdl) : [];
  return {
    name: member.name, Name: _capital(member.name), kebab: _kebab(member.name), label: _capital(_words(member.name)), member: member,
    kind: kind, isSelect: kind === 'select', isCheckbox: kind === 'checkbox', isField: kind !== 'select' && kind !== 'checkbox',
    enumNames: names, optionsName: member.isEnum ? _uncap(member.type) + 'Values' : '',
    required: member.required, draftType: member.isBoolean ? 'bool' : 'string', tsType: member.isBoolean ? 'boolean' : 'string',
    initial: member.isBoolean ? 'false' : member.isEnum && member.required ? _quote(names[0]) : '""',
    from: _draftOf(member), check: _checkOf(member),
    body: member.isNumber ? 'http.numberOf(draft.' + member.name + ')'
      : member.isBoolean && !member.required ? 'http.flag(draft.' + member.name + ', draft.from?.' + member.name + ')' : 'draft.' + member.name,
    // the user has to write it: a select and a checkbox always have a value
    typed: member.required && kind !== 'select' && kind !== 'checkbox',
  };
}

function _editable(member, lifecycleField) {
  return !member.technical && !member.readOnly && member.name !== lifecycleField;
}

function _readOnlyNames(members) {
  return members.filter(function (m) { return m.readOnly; }).map(function (m) { return _quote(m.name); }).join(', ');
}

function _formRow(member, zdl, skipped, siblings) {
  const members = _members(member.nested, zdl, skipped);
  const shared = siblings.filter(function (m) { return m.nested === member.nested; }).length > 1;
  const One = shared ? _capital(member.name) : member.nested; // addAddress, setAddressStreet
  const min = _limit(member, 'minlength') || 0;
  const editable = members.filter(function (m) { return _editable(m, null); });
  editable.filter(function (m) { return !_isScalar(m); }).forEach(function (m) {
    skipped.push({ name: member.nested + '.' + m.name, reason: 'a list or an object inside a row has no control' });
  });
  const fields = editable.filter(_isScalar).map(function (m) { return _control(m, zdl); });
  const keys = [];
  for (let i = 0; i < min; i++) keys.push(i);
  return {
    name: member.name, One: One, type: member.nested, draft: member.nested + 'Draft', min: min, max: _maxOf(member),
    kebab: _kebab(member.name), label: _capital(_words(member.name)), oneLabel: _words(One), fields: fields, initialKeys: keys,
    readOnly: _readOnlyNames(members),
    setters: fields.map(function (f) { return { name: 'set' + One + f.Name, field: f.name, type: f.draftType }; }),
  };
}

function _unique(list, key) {
  return list.filter(function (item, i) { return list.findIndex(function (o) { return o[key] === item[key]; }) === i; });
}

// the form of an input type (the aggregate or an input), with the commands that send it
function _form(inputName, commands, entity, zdl, skipped) {
  const isEntity = inputName === String(entity.name);
  const members = _members(inputName, zdl, skipped);
  const lifecycleField = isEntity && entity.lifecycle ? String(entity.lifecycle.field) : null;
  const editable = members.filter(function (m) { return _editable(m, lifecycleField); });
  const lists = editable.filter(function (m) { return m.nested && m.isArray; });
  editable.filter(function (m) { return !_isScalar(m) && lists.indexOf(m) < 0; }).forEach(function (m) {
    skipped.push({ name: inputName + '.' + m.name, reason: 'an object, or a list of simple values, has no control' });
  });
  const name = inputName.replace(/Input$/, '');
  const form = {
    name: name, one: _uncap(name), kebab: _kebab(name), input: inputName, isEntity: isEntity, draft: name + 'Draft', commands: commands,
    fields: editable.filter(_isScalar).map(function (m) { return _control(m, zdl); }),
    rows: lists.map(function (m) { return _formRow(m, zdl, skipped, lists); }),
    readOnly: _readOnlyNames(members), prefills: commands.some(function (c) { return c.isUpdate; }), many: commands.length > 1,
  };
  if (!isEntity) form.fields.forEach(function (f) { f.body = f.body.replace(/draft\.from\?\.\w+/, 'null'); }); // its draft has no `from`
  // an edit starts from the entity: the values of the fields that both have
  const own = {};
  _members(String(entity.name), zdl, []).forEach(function (m) { own[m.name] = m; });
  form.fields.forEach(function (f) {
    const source = own[f.name];
    f.fromEntity = source && source.type === f.member.type && !source.isArray ? _draftOf(source) : f.initial;
  });
  form.rows.forEach(function (r) { r.inEntity = !!(own[r.name] && own[r.name].nested === r.type); });
  form.rowDrafts = _unique(form.rows, 'type');
  const all = form.rows.reduce(function (list, r) { return list.concat(r.fields); }, form.fields);
  form.selects = _unique(all.filter(function (f) { return f.isSelect; }), 'optionsName').map(function (f) {
    return { name: f.optionsName, max: f.enumNames.length, values: f.enumNames.map(_quote).join(', ') };
  });
  form.hasSelects = form.selects.length > 0;
  form.hasFields = all.some(function (f) { return f.isField; });
  form.hasCheckboxes = all.some(function (f) { return f.isCheckbox; });
  form.usesNumbers = all.some(function (f) { return f.kind === 'number'; });
  form.saves = commands.every(function (c) { return c.isCreate || c.isUpdate; });
  form.idKebab = isEntity ? form.kebab : commands[0].kebab;
  form.types = _typeNames([String(entity.name)].concat(form.rowDrafts.map(function (r) { return r.type; })), commands, true);
  form.methods = commands.map(function (c) { return c.method; }).join(', ');
  form.errorTypes = _typeNames([], commands.map(function (c) { return { errors: c.errors }; }), false);
  form.errors = _unique(commands.reduce(function (list, c) { return list.concat(c.errors); }, []), 'name');
  return form;
}

// --- Commands

function _roleOf(method, op, aggregate, zdl) {
  const input = method.parameter ? String(method.parameter) : null;
  const returnsAggregate = String(method.returnType) === aggregate && !method.returnTypeIsArray;
  if ((method.options && method.options.paginated) || method.returnTypeIsArray) return 'list';
  if (input !== null && input !== aggregate && !zdl.inputs[input]) return null;
  if (!method.paramId) return input !== null && op.verb !== 'GET' ? 'create' : null;
  if (op.verb === 'GET') return input === null && returnsAggregate ? 'get' : null;
  if (input === null && !method.transition && (op.verb === 'DELETE' || (!method.returnType && /^(delete|remove)/.test(method.name)))) return 'delete';
  if (input !== null && !method.transition && (input === aggregate || /^update/.test(method.name))) return 'update';
  return 'action';
}

function _command(method, op, role, p, zdl) {
  const name = String(method.name);
  const returns = method.returnType && !method.returnTypeIsArray ? String(method.returnType) : null;
  const returnsRecord = returns !== null && !!(zdl.entities[returns] || (zdl.outputs || {})[returns]);
  const commit = Array.from(method.commitOn || []).map(String);
  const errors = Array.from(method.errors || []).map(function (e) {
    return {
      name: String(e.name), one: _uncap(String(e.name)), label: _capital(_words(e.name)), output: !!e.output,
      status: String(helpers.zdl.errorHttpStatus(method, String(e.name))), commits: commit.indexOf(String(e.name)) >= 0,
    };
  });
  const bare = name.replace(p.entity, '') || name;
  const states = _states(method);
  const lifecycle = p.lifecycle;
  const isEntityForm = String(method.parameter) === p.entity;
  const command = {
    method: name, Method: _capital(name), kebab: _kebab(name), id: p.serviceId + '.' + _kebab(name),
    short: _kebab(bare), label: role === 'update' ? 'Edit' : _capital(_words(bare)), title: isEntityForm && role === 'create' ? 'New ' + p.label : isEntityForm && role === 'update' ? 'Edit ' + p.label : _capital(_words(name)),
    role: role, isCreate: role === 'create', isUpdate: role === 'update', isDelete: role === 'delete',
    input: method.parameter ? String(method.parameter) : null, hasId: !!method.paramId,
    returns: returns, returnsRecord: returnsRecord, shape: returnsRecord ? returns : 'bool', returnsEntity: returns === p.entity,
    errors: errors, hasErrors: errors.length > 0,
    commitTest: errors.filter(function (e) { return e.commits; }).map(function (e) { return 'reply.error == ' + _quote(e.name); }).join(' || '),
    states: states, guard: 'true', verb: op.verb, path: op.path, status: op.status, url: _url(op, p),
  };
  command.draft = command.input ? command.input.replace(/Input$/, '') + 'Draft' : '';
  command.errorNames = errors.map(function (e) { return _quote(e.name); }).join(', ');
  command.promise = command.hasErrors ? 't.' + command.Method + 'Reply' : returnsRecord ? 't.' + returns : 'boolean';
  command.reply = command.hasErrors ? command.Method + 'Reply' : command.shape;
  if (states.length && lifecycle) {
    command.guard = '[' + states.map(_quote).join(', ') + '].includes(' + p.one + '.' + lifecycle.field + (lifecycle.required ? '' : ' ?? ""') + ')';
  }
  return command;
}

// the URL of an operation as a TypeScript template, with the id as `id`
function _url(op, p) {
  return '`' + op.path.replace(/\{[^}]+\}/, p.idText ? '${encodeURIComponent(id)}' : '${id}') + '`';
}

// --- The plan

function _checkService(service, zdl) {
  const ui = service.options.ui;
  if (typeof ui !== 'string' || ui.indexOf('{') >= 0) {
    throw new Error('@ui of ' + service.name + ': exact-spa needs a path without variables, as @ui("/customers")');
  }
  _uiServices(zdl).forEach(function (other) {
    if (String(other.name) !== String(service.name) && String(other.aggregates[0]) === String(service.aggregates[0])) {
      throw new Error('@ui: ' + service.name + ' and ' + other.name + ' are for the same aggregate, exact-spa needs one service for each');
    }
  });
}

function spaPlan(service, zdl) {
  _checkService(service, zdl);
  const aggregate = String(service.aggregates[0]);
  const entity = zdl.entities[aggregate];
  const operations = _operations(zdl);
  const lifecycle = entity.lifecycle ? entity.fields[entity.lifecycle.field] : null;
  const schema = _schema(aggregate, zdl);
  const skipped = [];
  const p = {
    entity: aggregate, one: String(entity.instanceName), many: String(entity.instanceNamePlural), kebab: _kebab(aggregate),
    label: _words(aggregate), Label: _capital(_words(aggregate)), labelMany: _words(entity.classNamePlural), kebabMany: _kebab(entity.classNamePlural), LabelMany: _capital(_words(entity.classNamePlural)),
    ui: String(service.options.ui), serviceName: String(service.name), serviceId: _kebab(service.name),
    lifecycle: lifecycle ? { field: String(lifecycle.name), required: !!(lifecycle.validations || {}).required,
      values: _enumNames(lifecycle.type, zdl), initial: String(entity.lifecycle.initial) } : null,
    idText: !!(schema && schema.properties && schema.properties.id && String(schema.properties.id.type) === 'string'),
    list: null, get: null, commands: [], forms: [], types: [],
  };
  p.idType = p.idText ? 'string' : 'number';
  p.idRoute = p.idText ? 'string' : 'uint';
  p.idNone = p.idText ? '""' : '0';

  Object.values(service.methods).forEach(function (method) {
    const name = String(method.name);
    const op = operations[name];
    const skip = function (reason) { skipped.push({ name: name, reason: reason }); };
    if (!op) return skip('no operation in the OpenAPI');
    if (method.naturalId) return skip('a natural id is not supported');
    if (op.pathParams.length !== (method.paramId ? 1 : 0)) return skip('its path has other variables than the id');
    const role = _roleOf(method, op, aggregate, zdl);
    if (!role) return skip('no screen for this kind of method');
    if (role === 'list' && p.list) return skip('the list is ' + p.list.method);
    if (role === 'get' && p.get) return skip('the detail is ' + p.get.method);
    if (role === 'list') {
      p.list = { method: name, op: op, row: String(method.returnType), criteriaType: method.parameter ? String(method.parameter) : null };
    } else if (role === 'get') {
      p.get = { method: name, url: _url(op, p), verb: op.verb, path: op.path };
    } else {
      p.commands.push(_command(method, op, role, p, zdl));
    }
  });
  if (!p.get) { // the buttons of an id are on the detail; the list has only its delete
    const orphan = function (c) { return c.hasId && !(c.isDelete && p.list); };
    p.commands.filter(orphan).forEach(function (c) { skipped.push({ name: c.method, reason: 'its button is on the detail, and there is no detail' }); });
    p.commands = p.commands.filter(function (c) { return !orphan(c); });
  }

  _addType(aggregate, p.types, zdl, skipped);
  if (p.list) _addType(p.list.row, p.types, zdl, skipped);
  p.commands.forEach(function (c) {
    if (c.returnsRecord) _addType(c.returns, p.types, zdl, skipped);
    c.errors.forEach(function (e) { if (e.output) _addType(e.name, p.types, zdl, skipped); });
  });
  const membersOf = function (name) { return p.types.filter(function (t) { return t.name === name; })[0].members; };
  p.commands.forEach(function (c) {
    c.errors.forEach(function (e) {
      const shown = e.output ? membersOf(e.name).filter(_isScalar).map(function (m) { return _textOf(m, 'e'); }) : [];
      e.detailText = shown.length ? '[' + shown.join(', ') + '].filter(t => t != "").join(", ")' : '';
    });
  });

  p.commands.filter(function (c) { return c.input; }).forEach(function (c) {
    if (p.forms.some(function (f) { return f.input === c.input; })) return;
    const users = c.input === aggregate ? [] : _uiServices(zdl).filter(function (s) {
      return Object.values(s.methods).some(function (m) { return String(m.parameter) === c.input && operations[String(m.name)]; });
    });
    if (users.length > 1) {
      throw new Error('@ui: ' + users.map(function (s) { return s.name; }).join(' and ') + ' share the input ' + c.input + ', give each its own');
    }
    p.forms.push(_form(c.input, p.commands.filter(function (o) { return o.input === c.input; }), entity, zdl, skipped));
  });
  p.formPages = p.forms.reduce(function (all, f) { return all.concat(f.commands.map(function (c) { return { c: c, f: f }; })); }, []);
  p.creates = p.commands.filter(function (c) { return c.isCreate; });
  p.links = p.commands.filter(function (c) { return c.hasId && c.input; }); // open a form from the detail
  p.buttons = p.commands.filter(function (c) { return c.hasId && !c.input; }); // pressed on the detail, after a confirmation
  // after a create the user sees what was created, when there is a detail
  p.commands.forEach(function (c) { c.opensDetail = c.isCreate && !!p.get && c.returnsEntity; });
  p.hasDelete = p.buttons.some(function (c) { return c.isDelete; });
  p.usesPrimary = p.links.length > 0 || p.buttons.some(function (c) { return !c.isDelete; });
  p.canBeRefused = p.buttons.some(function (c) { return c.hasErrors; });
  p.buttonErrors = _typeNames([], p.buttons.filter(function (c) { return c.hasErrors; }).map(function (c) { return { errors: c.errors }; }), false);
  p.hasDetailButtons = p.links.length + p.buttons.length > 0;
  p.replies = p.commands.filter(function (c) { return c.hasErrors; });
  p.detailTypes = _typeNames([aggregate], p.buttons, false);
  p.pageNames = (p.list ? [aggregate + 'ListPage'] : []).concat(p.get ? [aggregate + 'DetailPage'] : [],
    p.formPages.map(function (page) { return page.c.Method + 'Page'; })).join(', ');

  if (p.get) {
    const members = membersOf(aggregate);
    p.title = _titleOf(members, p.one);
    p.detailFields = members.filter(function (m) { return _isScalar(m) && m.name !== p.title.field; }).map(function (m) { return _show(m, p.one); });
    p.detailRows = members.filter(function (m) { return m.nested && m.isArray; }).map(function (m) {
      const texts = membersOf(m.nested).filter(_isScalar).map(function (f) { return _textOf(f, 'item'); });
      return { name: m.name, kebab: _kebab(m.name), label: _capital(_words(m.name)), text: '[' + texts.join(', ') + '].filter(t => t != "").join(", ")' };
    });
  }
  if (p.get) {
    p.hasDetailBody = p.detailFields.length + p.detailRows.length > 0;
    const texts = p.detailFields.concat(p.detailRows, p.buttons.reduce(function (all, c) { return all.concat(c.errors); }, []));
    p.showsNumbers = _uses(texts, 'numberText(');
    p.showsEnums = _uses(texts, 'enumText(');
  }
  if (p.list) _planList(p, membersOf(p.list.row), zdl, skipped);
  p.routes = _routes(p);
  p.drafts = _drafts(p);
  p.usesNumbers = p.forms.some(function (f) { return f.usesNumbers; }) || !!(p.list && p.list.criteria.some(function (c) { return c.isNumber; }));
  p.rules = _screenRules(p, service, zdl);
  p.skipped = _unique(skipped, 'name');
  return p;
}

function _planList(p, members, zdl, skipped) {
  const list = p.list;
  const op = list.op;
  const row = list.row === p.entity ? p.one : _uncap(list.row);
  if (!members.some(function (m) { return m.name === 'id'; })) {
    throw new Error(list.method + ': ' + list.row + ' has no id, and the rows of a list need one');
  }
  list.one = row;
  list.pageType = list.row + 'Page';
  list.max = _MAX_PAGE;
  list.id = row + '.id ?? ' + p.idNone;
  list.key = '${' + list.id + '}';
  list.title = _titleOf(members, row);
  list.titleLabel = _capital(_words(list.title.field));
  list.titleKebab = _kebab(list.title.field);
  list.links = !!p.get;
  list.columns = members.filter(function (m) { return _isScalar(m) && m.name !== list.title.field && m.name !== 'id'; }).slice(0, 5)
    .map(function (m) { return _show(m, row); });
  members.filter(function (m) { return m.nested && m.isArray; }).forEach(function (m) {
    list.columns.push({ name: m.name, kebab: _kebab(m.name), label: _capital(_words(m.name)), text: '`${' + row + '.' + m.name + '.length}`' });
  });
  list.criteria = !list.criteriaType ? [] : _members(list.criteriaType, zdl, skipped).filter(_isScalar).map(function (m) {
    const values = m.isEnum ? _enumNames(m.type, zdl) : m.isBoolean ? ['true', 'false'] : [];
    const value = 'criteria.' + m.name;
    return {
      name: m.name, Name: _capital(m.name), kebab: _kebab(m.name), label: _capital(_words(m.name)), isNumber: m.isNumber, member: m,
      isSelect: values.length > 0, values: values.map(_quote).join(', '),
      send: m.isNumber ? 'http.numberOf(' + value + ')' : m.isBoolean ? value + ' === "" ? null : ' + value + ' === "true"' : value,
    };
  });
  list.hasCriteria = list.criteria.length > 0;
  const selects = list.criteria.filter(function (c) { return c.isSelect; });
  list.hasSelects = selects.length > 0;
  list.hasTexts = list.criteria.length > selects.length;
  list.optionNames = selects.map(function (c) { return c.name + 'Options'; }).join(', ');
  list.showsNumbers = _uses(list.columns, 'numberText(');
  list.showsEnums = _uses(list.columns, 'enumText(');
  list.inBody = list.hasCriteria && !!op.body;
  list.paged = op.query.indexOf('page') >= 0;
  const size = ['limit', 'size', 'pageSize'].filter(function (n) { return op.query.indexOf(n) >= 0; })[0];
  const query = list.paged ? ['page'] : [];
  if (list.paged && size) query.push(size + ': http.PAGE_SIZE');
  if (list.hasCriteria && !list.inBody) list.criteria.forEach(function (c) { query.push(c.name + ': ' + c.send); });
  list.query = query.length ? '{ ' + query.join(', ') + ' }' : '';
  list.sizeParam = size || '';
  // the delete of a row asks first; one that the server can refuse is only on the detail, where there is room to say why
  list.remove = p.commands.filter(function (c) { return c.isDelete && !c.hasErrors; })[0] || null;
}

// what a file with these commands imports from the types: what they answer, and the data of their errors
function _typeNames(names, commands, readsReplies) {
  const all = commands.reduce(function (list, c) {
    const reply = c.hasErrors ? [c.reply] : readsReplies && c.returnsRecord ? [c.returns] : [];
    return list.concat(reply, c.errors.filter(function (e) { return e.output; }).map(function (e) { return e.name; }));
  }, names);
  return all.filter(function (n, i) { return all.indexOf(n) === i; }).join(', ');
}

// the routes of a service, each under the screen that Back goes to: [{ indent, name, path, page }]
function _routes(p) {
  const criteria = p.list ? p.list.criteria.map(function (c) { return c.name + ': string = ""'; }) : [];
  const query = criteria.concat(['page: uint = 0', 'view: string = "table"']).join(' & ');
  const top = p.list ? '    ' : '  '; // under home, and under the list
  const id = p.ui + '/:id: ' + p.idRoute;
  const routes = p.list ? [{ indent: '  ', name: p.many, path: '"' + p.ui + '" ?' + query, page: p.entity + 'ListPage' }] : [];
  p.creates.forEach(function (c, i) {
    routes.push({ indent: top, name: c.method, path: '"' + p.ui + '/' + (i === 0 ? 'new' : c.kebab) + '"', page: c.Method + 'Page' });
  });
  if (p.get) routes.push({ indent: top, name: p.one, path: '"' + id + '"', page: p.entity + 'DetailPage' });
  p.links.forEach(function (c) {
    routes.push({ indent: top + '  ', name: c.method, path: '"' + id + '/' + (c.isUpdate ? 'edit' : c.short) + '"', page: c.Method + 'Page' });
  });
  // a route with others under it ends with a colon
  routes.forEach(function (r, i) { r.end = routes[i + 1] && routes[i + 1].indent.length > r.indent.length ? ':' : ''; });
  return routes;
}

// the drafts of the forms and of their rows, once each
function _drafts(p) {
  const found = [];
  p.forms.forEach(function (f) {
    f.rows.forEach(function (r) { found.push({ name: r.draft, from: r.type, isRow: true, fields: r.fields, rows: [], readOnly: r.readOnly }); });
    found.push({ name: f.draft, from: f.isEntity ? f.input : '', isRow: false, fields: f.fields, rows: f.rows, readOnly: f.readOnly });
  });
  return _unique(found, 'name');
}

// --- Rules that nothing checks yet (option showRules): [{ name: <method of the screen>, rules: [{ name, text }] }]

function _screenRules(p, service, zdl) {
  const named = function (method) {
    return _ruleNames(service.methods[method]).reduce(function (all, n) { return all.concat(_namedRules(n, zdl)); }, []);
  };
  const screen = function (method, rules) {
    return { name: method, rules: _unique(rules.map(function (r) {
      return { name: String(_ruleKey(r)), text: _quote(String(r.value ? r.value : _capital(_words(r.name))).replace(/\s+/g, ' ').trim()) };
    }), 'name') };
  };
  const screens = [];
  if (p.list) {
    const rows = (zdl.outputs || {})[p.list.row] ? _typeRules(p.list.row, zdl) : []; // the rules of an aggregate are on its detail
    screens.push(screen(p.list.method, named(p.list.method).concat(rows, _typeRules(p.list.criteriaType, zdl))));
  }
  if (p.get) {
    const own = named(p.get.method).concat(_typeRules(p.entity, zdl));
    screens.push(screen(p.get.method, p.buttons.reduce(function (all, c) { return all.concat(named(c.method)); }, own)));
  }
  p.formPages.forEach(function (page) {
    screens.push(screen(page.c.method, named(page.c.method).concat(_typeRules(page.c.input, zdl))));
  });
  return screens.filter(function (s) { return s.rules.length > 0; });
}

// --- Whole app

function spaPlans(zdl) {
  return _uiServices(zdl).map(function (s) { return spaPlan(s, zdl); });
}

function spaTitle(zdl) {
  return String((zdl.config || {}).title || 'ZenWave app');
}

function spaAppId(zdl) {
  return String((zdl.config || {}).basePackage || 'io.example.app').replace(/[^A-Za-z0-9.]/g, '');
}

// { p, f }: the form of an input and the plan of its service, or null. The files of an input use it, in `when` too.
function spaInputForm(inputName, zdl) {
  const found = spaPlans(zdl).reduce(function (all, p) {
    return all.concat(p.forms.filter(function (f) { return f.input === String(inputName); }).map(function (f) { return { p: p, f: f }; }));
  }, []);
  return found[0] || null;
}

// { p, f }: the form of the aggregate of a service, or null
function spaEntityForm(service, zdl) {
  const p = spaPlan(service, zdl);
  const form = p.forms.filter(function (f) { return f.isEntity; })[0];
  return form ? { p: p, f: form } : null;
}

// the values of the enums, once each, with their first text: [{ name, label }]
function spaEnumValues(zdl) {
  const values = Object.values(zdl.enums || {}).reduce(function (all, e) { return all.concat(Object.values(e.values)); }, []);
  return _unique(values.map(function (v) {
    return { name: String(v.name), label: _capital(String(v.name).toLowerCase().replace(/_/g, ' ')) };
  }), 'name');
}

// `when` of the files of a service: it has a list, a detail (get), or a form of its aggregate (form)
function spaHas(what, service, zdl) {
  if (!service.options || !service.options.ui) return false;
  const p = spaPlan(service, zdl);
  return what === 'form' ? p.forms.some(function (f) { return f.isEntity; }) : !!p[what];
}

// file name of the form of an input, '' when no command of a @ui service takes it
function spaInputFile(inputName, zdl) {
  const found = spaInputForm(inputName, zdl);
  return found ? found.f.kebab : '';
}
