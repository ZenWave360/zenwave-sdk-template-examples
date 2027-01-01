// The forms in Contract and in TypeScript. A draft holds what the user typed: every value is text, but a checkbox.
// TypeScript checks it and makes the body. What a form has comes from `ui.formModel` of the SDK, in page.form.

/** The form of a screen: its fields, its rows and the commands that send it. */
function contractFormCode(page, plan, commands, zdl) {
  const isEntity = page.kind === 'form';
  const input = String(page.form.type);
  const users = commands.filter(function (c) { return page.commands.some(function (m) { return m.name === c.method; }); });
  const prefills = users.some(function (c) { return c.role === 'update'; });
  const members = contractMembers(input, zdl);
  const found = _items(page.form.items, members, input);
  const own = contractMembers(String(plan.entity.name), zdl); // an edit starts from the entity: the values of the fields that both have
  const fields = found.fields.map(function (f) {
    const source = own.filter(function (m) { return m.name === f.member.name && m.type === f.member.type && !m.isArray; })[0];
    const control = _control(f.member, isEntity, zdl);
    return Object.assign(control, { fromEntity: source ? _draftOf(source) : control.initial });
  });
  const rows = found.rows.map(function (r) { return _formRow(r, found.rows, own, zdl); });
  const controls = fields.concat(rows.flatMap(function (r) { return r.fields; }));
  const errors = _onceBy(users.flatMap(function (c) { return c.errors; }), 'name');
  const rowDrafts = _onceBy(rows, 'type');
  const name = isEntity ? plan.name : users[0].Method;
  const some = function (test) { return controls.some(test); };
  return {
    name: name, file: String(page.file), titleId: String(page.file).replace(/-form$/, '') + '.form.title', draft: name + 'Draft', entity: isEntity ? input : '',
    commands: users, methods: users.map(function (c) { return c.method; }).join(', '), prefills: prefills, fields: fields, rows: rows, rowDrafts: rowDrafts,
    readOnly: _readOnlyNames(members), fixed: isEntity ? _initialState(plan, members) : [], errors: errors, skipped: found.skipped.concat(rows.flatMap(function (r) { return r.skipped; })),
    selects: _onceBy(controls.filter(function (c) { return c.isSelect; }), 'optionsName').map(function (c) {
      return { name: c.optionsName, max: c.enumNames.length, values: c.enumNames.map(contractString).join(', ') };
    }),
    types: contractTypeNames((prefills || isEntity ? [String(plan.entity.name)] : []).concat(rowDrafts.map(function (r) { return r.type; })), users),
    errorTypes: contractErrorTypes(users),
    imports: ['Card'].concat(rows.length > 0 ? ['Control', 'Danger'] : [], some(function (c) { return c.isCheckbox; }) ? 'CheckboxField' : [],
      some(function (c) { return c.isField && !c.isTextarea; }) ? 'Field' : [], rows.length > 0 ? 'FieldError' : [], ['FormButtons', 'Page', 'Problem'], errors.length > 0 ? 'Refusal' : [],
      some(function (c) { return c.isSelect; }) ? 'SelectField' : [], some(function (c) { return c.isTextarea; }) ? 'TextareaField' : [],
      some(function (c) { return c.isField; }) || rows.length > 0 ? 'errorOf' : [],
      errors.some(function (e) { return e.detailText.indexOf('numberText(') >= 0; }) ? 'numberText' : []).join(', '),
    showsEnums: errors.some(function (e) { return e.detailText.indexOf('enumText(') >= 0; }),
  };
}

/** The drafts of some forms and of their rows, once each. */
function contractDrafts(forms) {
  return _onceBy(forms.flatMap(function (f) {
    return f.rows.map(function (r) { return { name: r.draft, from: r.type, isRow: true, fields: r.fields, rows: [], fixed: [], readOnly: r.readOnly }; })
      .concat({ name: f.draft, from: f.entity, isRow: false, fields: f.fields, rows: f.rows, fixed: f.fixed, readOnly: f.readOnly });
  }), 'name');
}

// --- Private

// the items of a form with their member of the record: { fields, rows, skipped }. `id`, `version` and what the API only gives are not asked for
function _items(items, members, owner) {
  const all = Array.from(items).map(function (item) { return { item: item, member: members.filter(function (m) { return m.name === String(item.name); })[0] }; })
    .filter(function (i) { return i.member && !i.member.readOnly && i.member.name !== 'id'; });
  const ofKind = function (kind) { return all.filter(function (i) { return i.item.kind === kind; }); };
  return {
    fields: ofKind('field'), rows: ofKind('rows'),
    skipped: all.filter(function (i) { return ['field', 'rows'].indexOf(String(i.item.kind)) < 0; }).map(function (i) {
      return { name: owner + '.' + i.item.name, reason: i.item.kind === 'object' ? 'an object has no control' : 'a list of simple values has no control' };
    }),
  };
}

function _control(member, hasFrom, zdl) {
  const isSelect = member.isEnum && member.control === 'select';
  const names = member.isEnum ? contractEnumNames(member.type, zdl) : [];
  const draft = 'draft.' + member.name;
  return {
    name: member.name, Name: helpers.naming.capitalize(member.name), kebab: helpers.naming.kebabCase(member.name), label: helpers.naming.humanize(member.name), member: member,
    isSelect: isSelect, isCheckbox: member.isBoolean, isField: !isSelect && !member.isBoolean, isDate: member.control === 'date', isTextarea: member.control === 'textarea', isNumber: member.isNumber,
    enumNames: names, optionsName: isSelect ? helpers.naming.asInstanceName(member.type) + 'Values' : '',
    required: member.required, draftType: member.isBoolean ? 'bool' : 'string', tsType: member.isBoolean ? 'boolean' : 'string',
    initial: member.isBoolean ? 'false' : member.isEnum && member.required ? contractString(names[0]) : '""',
    from: _draftOf(member), check: _checkOf(member),
    body: member.isNumber ? 'http.numberOf(' + draft + ')' : member.isBoolean && !member.required ? 'http.flag(' + draft + ', ' + (hasFrom ? 'draft.from?.' + member.name : 'null') + ')' : draft,
    typed: member.required && !member.isEnum && !member.isBoolean, // the user has to write it: the others always have a value
  };
}

function _formRow(found, siblings, own, zdl) {
  const member = found.member;
  const type = member.nested;
  const isShared = siblings.filter(function (r) { return r.member.nested === type; }).length > 1;
  const One = isShared ? helpers.naming.capitalize(member.name) : type; // addAddress, setAddressStreet
  const members = contractMembers(type, zdl);
  const items = _items(found.item.items, members, type);
  const fields = items.fields.map(function (f) { return _control(f.member, true, zdl); });
  const size = contractSize(member);
  return {
    name: member.name, One: One, type: type, draft: type + 'Draft', min: size.min, max: size.max, kebab: helpers.naming.kebabCase(member.name),
    label: helpers.naming.humanize(member.name), oneLabel: helpers.naming.humanize(One, 'lower'), fields: fields, skipped: items.skipped,
    initialKeys: Array.from({ length: size.min }, function (_, i) { return i; }), readOnly: _readOnlyNames(members),
    setters: fields.map(function (f) { return { name: 'set' + One + f.Name, field: f.name, type: f.draftType }; }),
    inEntity: own.some(function (m) { return m.name === member.name && m.nested === type; }),
  };
}

// Contract expression with the draft value (text, or bool for a checkbox) of a member of `v`
function _draftOf(member) {
  const v = 'v.' + member.name;
  if (member.isBoolean) return member.required ? v : v + ' ?? false';
  if (member.isNumber) return member.required ? '`${' + v + '}`' : 'match ' + v + ' { case some(n) => `${n}`, case none => "" }';
  return member.required ? v : v + ' ?? ""';
}

// the check of a control in TypeScript: { check, rules }, see runtime/behavior/rules.ts
function _checkOf(member) {
  const limits = contractLimits(member);
  const names = Object.keys(limits);
  if (member.isBoolean || (names.length === 0 && !member.isNumber)) return null;
  const rules = names.map(function (n) { return n + ': ' + (n === 'pattern' ? 'new RegExp(' + contractString(limits.pattern) + ')' : limits[n]); });
  return { check: member.isNumber ? 'number' : 'text', rules: names.length > 0 ? '{ ' + rules.join(', ') + ' }' : '{}' };
}

// the field of the @lifecycle has no control, and an API that requires it gets the first state: [{ name, value, body }]
function _initialState(plan, members) {
  const lifecycle = plan.entity.options.lifecycle;
  return members.filter(function (m) { return m.name === plan.statusField && m.required && !m.readOnly && lifecycle.initial; }).map(function (m) {
    return { name: m.name, value: String(lifecycle.initial), body: 'draft.from?.' + m.name + ' ?? ' + contractString(lifecycle.initial) };
  });
}

function _readOnlyNames(members) {
  return members.filter(function (m) { return m.readOnly; }).map(function (m) { return contractString(m.name); }).join(', ');
}

function _onceBy(list, key) {
  return list.filter(function (item, i) { return list.findIndex(function (o) { return o[key] === item[key]; }) === i; });
}
