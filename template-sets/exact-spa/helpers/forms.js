// The forms in Contract and in TypeScript. A draft holds what the user typed: every value is text, but a checkbox.
// TypeScript checks it and makes the body. What a form has comes from `ui.formModel` of the SDK, in page.form.

/** The form of a screen: its controls, its lists and the commands that send it. The fields of an object are flat: `originCountry`. */
function contractFormCode(page, plan, commands, zdl) {
  const isEntity = page.kind === 'form';
  const input = String(page.form.type);
  const users = commands.filter(function (c) { return page.commands.some(function (m) { return m.name === c.method; }); });
  const prefills = users.some(function (c) { return c.role === 'update'; });
  const name = isEntity ? plan.name : users[0].Method;
  // an edit starts from the entity: the values of the fields that both have
  const later = [];
  const found = _collect(page.form.items, input, _place({ form: name, hasFrom: isEntity, source: prefills ? String(plan.entity.name) : null, variable: 'draft', ones: [], later: later, zdl: zdl }), zdl);
  const names = found.fields.concat(found.rows).map(function (f) { return f.name; });
  names.forEach(function (n, i) {
    if (names.indexOf(n) !== i) throw new Error('the form of ' + input + ' has two fields that are ' + n + ' when its objects are flat');
  });
  const rows = found.rows;
  later.forEach(function (finish) { finish(); });
  const controls = found.fields.concat(rows.flatMap(function (r) { return r.fields; }));
  const errors = _onceBy(users.flatMap(function (c) { return c.errors; }), 'name');
  const rowDrafts = _onceBy(rows, 'draft');
  const rowPrefills = _onceBy(rows.map(function (r) { return r.prefill; }).filter(function (p) { return p; }), 'fn');
  const some = function (test) { return controls.some(test); };
  return {
    name: name, file: String(page.file), titleId: String(page.file).replace(/-form$/, '') + '.form.title', draft: name + 'Draft', entity: isEntity ? input : '',
    commands: users, methods: users.map(function (c) { return c.method; }).join(', '), prefills: prefills, fields: found.fields, rows: rows, rowDrafts: rowDrafts, rowPrefills: rowPrefills,
    plain: found.fields.filter(function (f) { return f.path.length === 1; }), groups: found.groups, entries: found.entries,
    readOnly: _readOnlyNames(contractMembers(input, zdl)), fixed: isEntity ? _initialState(plan, contractMembers(input, zdl)) : [], errors: errors, skipped: found.skipped,
    selects: _onceBy(controls.filter(function (c) { return c.isSelect; }), 'optionsName').map(function (c) {
      return { name: c.optionsName, max: c.enumNames.length, values: c.enumNames.map(contractString).join(', ') };
    }),
    types: contractTypeNames((prefills || isEntity ? [String(plan.entity.name)] : []).concat(rowDrafts.map(function (r) { return r.from; }), rowPrefills.map(function (p) { return p.record; }))
      .filter(function (n) { return n; }), users),
    errorTypes: contractErrorTypes(users),
    imports: ['Card'].concat(rows.length > 0 ? ['Control', 'Danger'] : [], some(function (c) { return c.isCheckbox; }) ? 'CheckboxField' : [],
      some(function (c) { return c.isField && !c.isTextarea; }) ? 'Field' : [], rows.length > 0 ? 'FieldError' : [], ['FormButtons', 'Page', 'Problem'], errors.length > 0 ? 'Refusal' : [],
      some(function (c) { return c.isSelect; }) ? 'SelectField' : [], some(function (c) { return c.isTextarea; }) ? 'TextareaField' : [],
      some(function (c) { return c.isField || c.showsError; }) || rows.length > 0 ? 'errorOf' : [],
      errors.some(function (e) { return e.detailText.indexOf('numberText(') >= 0; }) ? 'numberText' : []).join(', '),
    showsEnums: errors.some(function (e) { return e.detailText.indexOf('enumText(') >= 0; }),
  };
}

/** The drafts of some forms and of their rows, once each. */
function contractDrafts(forms) {
  return _onceBy(forms.flatMap(function (f) {
    return f.rows.map(function (r) { return { name: r.draft, from: r.from, isRow: true, isValue: r.isValue, fields: r.fields, entries: r.entries, rows: [], fixed: [], readOnly: r.readOnly }; })
      .concat({ name: f.draft, from: f.entity, isRow: false, fields: f.fields, entries: f.entries, rows: f.rows, fixed: f.fixed, readOnly: f.readOnly });
  }), 'name');
}

// --- Private

/**
 * Where some fields are. `path` and `steps` are the objects around them, in the form and in the record that an edit starts from, whose type
 * is `source`. `optionals` are the objects around them that can be empty, `hasFrom` is true when the draft keeps the record that was read,
 * and `variable` is the draft in the checks. `later` runs when the whole form is read: what is required in an optional object
 * depends on all its names. `ones` are the names of the lists for their actions.
 */
function _place(values) {
  return Object.assign({ path: [], steps: [], optionals: [], isRow: false }, values);
}

// What the items of a form are, with the objects flat: { fields, groups, rows, entries, skipped }. `groups` are the objects, each with its
// fields, and `entries` make the body of the request. `id`, `version` and what the API only gives are not asked for
function _collect(items, typeName, place, zdl) {
  const members = contractMembers(typeName, zdl);
  const sources = place.source ? contractMembers(place.source, zdl) : [];
  const out = { fields: [], groups: [], rows: [], entries: [], skipped: [] };
  Array.from(items).forEach(function (item) {
    const named = function (m) { return m.name === String(item.name); };
    const member = members.filter(named)[0];
    if (!member || member.readOnly || member.name === 'id') return;
    const kind = String(item.kind);
    const source = sources.filter(named).filter(function (m) { return m.isArray === member.isArray && !!m.nested === !!member.nested && (m.nested || m.type === member.type); })[0] || null;
    const inside = Object.assign({}, place, { path: place.path.concat(member.name) });
    if (kind === 'field') {
      const field = _control(member, source, inside, zdl);
      out.fields.push(field);
      out.entries.push({ name: member.name, body: field.body });
      place.optionals.forEach(function (o) { o.names.push(field.name); });
    } else if (kind === 'object') {
      const group = { names: [] };
      const found = _collect(item.items, member.nested, Object.assign(inside, {
        steps: source ? place.steps.concat(source) : [], source: source && source.nested, optionals: member.required ? place.optionals : place.optionals.concat(group),
      }), zdl);
      if (found.fields.some(function (f) { return f.path.length === inside.path.length + 1; })) {
        out.groups.push({ label: helpers.naming.humanize(inside.path.join(' ')), kebab: _kebab(inside.path), fields: found.fields.filter(function (f) { return f.path.length === inside.path.length + 1; }) });
      }
      ['fields', 'groups', 'rows', 'skipped'].forEach(function (n) { out[n] = out[n].concat(found[n]); });
      out.entries.push({ name: member.name, body: _objectBody(found.entries, inside, member) });
    } else if ((kind === 'rows' || kind === 'values') && !place.isRow) {
      const row = _formRow(item, member, source, inside, zdl);
      out.rows.push(row);
      out.skipped = out.skipped.concat(row.skipped);
      out.entries.push({ name: member.name, body: 'draft.' + row.name + '.map(' + (row.isValue ? '(row) => ' + row.fields[0].body.replace(/\bdraft\./g, 'row.') : 'body' + row.draft) + ')' });
      place.optionals.forEach(function (o) { o.names.push(row.name); });
    } else {
      out.skipped.push({ name: typeName + '.' + item.name, reason: 'a list inside a row has no control' });
    }
  });
  return out;
}

// ['origin', 'country'] -> originCountry, the name in the draft
function _flat(path) {
  return path.map(function (n, i) { return i === 0 ? n : helpers.naming.capitalize(n); }).join('');
}

function _kebab(path) {
  return path.map(function (n) { return helpers.naming.kebabCase(n); }).join('.');
}

// the object of a request: null when it is optional and nothing is filled in
function _objectBody(entries, place, member) {
  const from = place.hasFrom ? 'draft.from?.' + place.path.join('?.') : 'null';
  const fields = entries.map(function (e) { return e.name + ': ' + e.body; }).join(', ');
  return 'http.object(' + from + ', { ' + fields + ' }, [' + _readOnlyNames(contractMembers(member.nested, place.zdl)) + '], ' + !member.required + ')';
}

function _control(member, source, place, zdl) {
  const isSelect = member.isEnum && member.control === 'select';
  const names = member.isEnum ? contractEnumNames(member.type, zdl) : [];
  const name = _flat(place.path);
  const draft = 'draft.' + name;
  const group = place.optionals[place.optionals.length - 1]; // nothing of it is required until something is filled in
  const required = member.required && !group;
  const initial = member.isBoolean ? 'false' : member.isEnum && required ? contractString(names[0]) : '""';
  const control = {
    name: name, Name: helpers.naming.capitalize(name), path: place.path, kebab: _kebab(place.path), member: member,
    label: helpers.naming.humanize(place.isRow ? place.path.join(' ') : member.name),
    isSelect: isSelect, isCheckbox: member.isBoolean, isField: !isSelect && !member.isBoolean, isDate: member.control === 'date', isTextarea: member.control === 'textarea', isNumber: member.isNumber,
    enumNames: names, optionsName: isSelect ? helpers.naming.asInstanceName(member.type) + 'Values' : '', showsError: isSelect && member.required && !!group,
    required: required, isGrouped: !!group, draftType: member.isBoolean ? 'bool' : 'string', tsType: member.isBoolean ? 'boolean' : 'string',
    initial: initial, from: source ? _inSource(place.steps, function (v) { return _draftOf(source, v + '.' + source.name); }, initial) : initial, prefilled: !!source,
    body: member.isNumber ? 'http.numberOf(' + draft + ')' : member.isBoolean && !member.required ? 'http.flag(' + draft + ', ' + (place.hasFrom ? 'draft.from?.' + place.path.join('?.') : 'null') + ')' : draft,
    typed: required && !member.isEnum && !member.isBoolean, // the user has to write it: the others always have a value
  };
  place.later.push(function () {
    control.check = _checkOf(member, group, place.variable);
    control.isAlone = !!group && group.names.length === 1;
  });
  return control;
}

// a list: one row for each object, or for each simple value, whose only field is `value`
function _formRow(item, member, source, place, zdl) {
  const name = _flat(place.path);
  const isValue = !member.nested;
  const type = isValue ? place.form + helpers.naming.capitalize(name) : member.nested;
  const element = function (m) { return Object.assign({}, m, { name: 'value', isArray: false, required: true, validations: { required: { value: true } }, pattern: null }); };
  const inRow = { form: place.form, hasFrom: !isValue, source: source && source.nested, variable: 'row', isRow: true, ones: [], later: place.later, zdl: zdl };
  const found = isValue ? { skipped: [], entries: [], fields: [_control(element(member), null, _place(Object.assign(inRow, { path: ['value'] })), zdl)] } : _collect(item.items, type, _place(inRow), zdl);
  const size = contractSize(member);
  const group = place.optionals[place.optionals.length - 1];
  const min = group ? 0 : size.min;
  const one = helpers.naming.capitalize(isValue ? _one(name) : type);
  const One = place.ones.indexOf(one) < 0 ? one : helpers.naming.capitalize(name); // addAddress, setAddressStreet
  place.ones.push(One);
  if (isValue) found.fields[0].label = helpers.naming.humanize(_one(member.name));
  const fn = 'draftOf' + type + (source && source.nested !== member.nested ? 'Of' + source.nested : '');
  const row = {
    name: name, path: place.path, One: One,
    type: type, draft: type + 'Draft', from: isValue ? '' : type, isValue: isValue, min: min, max: size.max, kebab: _kebab(place.path),
    label: helpers.naming.humanize(place.path.join(' ')), oneLabel: helpers.naming.humanize(One, 'lower'), fields: found.fields, entries: found.entries, skipped: found.skipped,
    initialKeys: Array.from({ length: min }, function (_, i) { return i; }), readOnly: isValue ? '' : _readOnlyNames(contractMembers(type, zdl)), prefilled: !!source,
    prefill: source ? {
      fn: fn, draft: type + 'Draft', record: source.nested || '', type: source.nested || contractValueType(source, zdl), keepsFrom: !isValue && source.nested === member.nested, hasFrom: !isValue,
      fields: isValue ? [{ name: 'value', from: _draftOf(element(source), 'v') }] : found.fields,
    } : null,
    fromEntity: source ? _inSource(place.steps, function (v) {
      return v + '.' + source.name + (contractSize(source).max > size.max ? '.slice(0, ' + size.max + ')' : '') + '.map((row, i) => ' + fn + '(row, i))';
    }, '[]') : null,
    setters: found.fields.map(function (f) { return { name: 'set' + One + f.Name, field: f.name, type: f.draftType }; }),
  };
  place.later.push(function () { row.minCheck = group && size.min > 0 ? _isFilled(group, place.variable) + ' ? ' + size.min + ' : 0' : String(min); });
  return row;
}

// tags -> tag, addresses -> address, categories -> category
function _one(name) {
  return String(name).replace(/ies$/, 'y').replace(/(ss|x|ch|sh)es$/, '$1').replace(/([^s])s$/, '$1');
}

// Contract expression over the record `v` inside some objects of it, which can be absent
function _inSource(steps, value, none) {
  const at = function (i, v) {
    if (i === steps.length) return value(v);
    const next = v + '.' + steps[i].name;
    return steps[i].required ? at(i + 1, next) : '(match ' + next + ' { case some(o' + i + ') => ' + at(i + 1, 'o' + i) + ', case none => ' + none + ' })';
  };
  return at(0, 'v');
}

// Contract expression with the draft value (text, or bool for a checkbox) of a value of the record
function _draftOf(member, v) {
  if (member.isBoolean) return member.required ? v : v + ' ?? false';
  if (member.isNumber) return member.required ? '`${' + v + '}`' : 'match ' + v + ' { case some(n) => `${n}`, case none => "" }';
  return member.required ? v : v + ' ?? ""';
}

// TypeScript that says if something of an optional object is filled in. Its names are complete only when the form is
function _isFilled(group, variable) {
  return 'check.some(' + group.names.map(function (n) { return variable + '.' + n; }).join(', ') + ')';
}

// the check of a control in TypeScript: { check, rules() }, see runtime/behavior/rules.ts
function _checkOf(member, group, variable) {
  const limits = contractLimits(member);
  const names = Object.keys(limits);
  if (member.isBoolean || (names.length === 0 && !member.isNumber)) return null;
  const valueOf = function (n) {
    return n === 'pattern' ? 'new RegExp(' + contractString(limits.pattern) + ')' : n === 'required' && group ? _isFilled(group, variable) : limits[n];
  };
  return { check: member.isNumber ? 'number' : 'text', rules: names.length > 0 ? '{ ' + names.map(function (n) { return n + ': ' + valueOf(n); }).join(', ') + ' }' : '{}' };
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
