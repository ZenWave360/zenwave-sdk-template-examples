// The pages of the services with `@ui("/path")`. Domain and roles of the methods come from `aggregate` (model.js):
// the pages call the same commands as the REST API, and know nothing about openapi.yml.

const _FORM_NAMES = ['page', 'notice', 'edit_url', 'rows', 'rows_shown'];
const _LIST_NAMES = ['search', 'total', 'page', 'pages', 'previous', 'next'];

function _words(name) { return _snake(name).replace(/_/g, ' '); }
function _sentence(name) { const w = _words(name); return w.charAt(0).toUpperCase() + w.slice(1); }

const _TYPED = { 'app.runtime.Date': ['date', 'a date'], 'app.runtime.Instant': ['datetime', 'a date and a time'], 'app.runtime.Decimal': ['decimal', 'a number'], 'app.runtime.Uuid': ['uuid', 'a UUID'] };

/** A field as a control. `at` says where its value is, when it is not a field of the form and of the aggregate: `text`, `textarea`, `number`, `checkbox`, `choice` (yes, no or empty), `select` (an enum), or one of `_TYPED`. */
function _control(field, inSearch, at) {
  const optional = field.optional;
  const special = field.enumName ? ['select', 'one of the options'] : _TYPED[field.blood];
  const kind = special ? special[0] : field.blood === 'bool' ? (optional || at ? 'choice' : 'checkbox') : field.blood !== 'str' ? 'number'
    : !inSearch && (field.widget === 'textarea' || !field.maxlength && !field.naturalId || field.maxlength > 255) ? 'textarea' : 'text';
  const value = at ? at.value : 'form.' + field.snake;
  const helper = 'app.runtime.web.';
  const text = kind === 'textarea' ? helper + 'lines(' + value + ')' : value;
  const parsed = special ? helper + 'typed("' + field.name + '", ' + value + ', ' + field.blood + (kind === 'datetime' ? '.parse_local(' : '.parse(') + value + (kind === 'datetime' ? '' : '.trim()') + '), "' + special[1] + '")?'
    : field.blood === 'str' ? '' : helper + 'optional_' + field.blood + '("' + field.name + '", ' + value + ')?';
  const c = (at ? at.c : 'c.') + field.snake;
  const result = {
    name: field.name, snake: field.snake, label: _sentence(field.name) + (kind === 'datetime' ? ' (UTC)' : ''), required: !optional && kind !== 'checkbox' && (field.blood !== 'str' || field.minlength > 0 || !!field.pattern && !new RegExp(field.pattern).test('')),
    maxlength: field.maxlength, clone: value + '.clone()',
    toDomain: field.blood === 'str' ? (optional ? helper + 'optional_text(' + text + ')' : kind === 'textarea' ? text : value + '.clone()')
      : optional ? parsed : kind === 'checkbox' ? parsed + ' ?? false' : helper + 'filled("' + field.name + '", ' + parsed.slice(0, -1) + '?)?',
    ofDomain: kind === 'datetime' ? (optional ? 'if ' + c + ' is .Some(v) { v.local_text() } else { "" }' : c + '.local_text()') : optional ? helper + 'text_of(' + c + ')' : field.blood === 'str' ? c + '.clone()' : '"${' + c + '}"',
    shown: kind === 'select' ? _snake(field.enumName) + '_label(' + (optional ? c : '.Some(' + c + ')') + ')' : field.blood === 'bool' ? helper + 'yes_no(' + (optional ? c : '.Some(' + c + ')') + ')' : optional ? helper + 'text_of(' + c + ')' : field.blood === 'str' ? c + '.clone()' : '"${' + c + '}"',
    enumFn: field.enumName ? _snake(field.enumName) : '', typed: !!special, field: field,
  };
  ['text', 'textarea', 'number', 'checkbox', 'choice', 'select', 'date', 'datetime', 'decimal', 'uuid'].forEach(function (k) { result[k] = k === kind; });
  return result;
}

function _kebab(name) { return _snake(name).replace(/_/g, '-'); }

/** The fields of a struct literal of a nested type, from its controls. */
function _literal(nested, controls, id) { return nested.type + ' { ' + (id ? [id] : []).concat(controls.map(function (g) { return g.field.snake + ': ' + g.toDomain; })).join(', ') + ' }'; }

/** One nested value: its controls in a <fieldset>, with names like `address_street`. */
function _group(f, form) {
  const inner = f.nested.fields.map(function (g) {
    if (g.structured) _refuse(g.where, 'the pages do not support a nested type inside another one');
    const name = f.snake + '_' + g.snake;
    const control = _control(g, false, { value: 'form.' + name, c: f.optional ? 'x.' : 'c.' + f.snake + '.' });
    control.snake = name;
    control.grouped = true;
    control.required = control.required && !f.optional;
    return control;
  });
  inner[0].opens = _sentence(f.name);
  inner[inner.length - 1].closes = true;
  inner.forEach(function (g) {
    form.fields.push(g);
    form.inits.push({ snake: g.snake, value: f.optional ? 'if c.' + f.snake + ' is .Some(x) { ' + g.ofDomain + ' } else { "" }' : g.ofDomain });
  });
  const made = _literal(f.nested, inner, '');
  form.parts.push({ snake: f.snake, toDomain: f.optional ? 'if "' + inner.map(function (g) { return '${form.' + g.snake + '}'; }).join('') + '".trim().is_empty() { .None } else { .Some(' + made + ') }' : made });
}

/** A list of nested values: a <fieldset> for each one, whose controls have the same names, and buttons to add and remove them. */
function _rowsOf(f, form) {
  const rows = { rows: true, form: form.name, name: f.name, snake: f.snake, label: _sentence(f.name), one: _words(f.nested.name), type: form.name + f.pascal + 'Row', child: f.child, field: f, itemType: f.nested.type };
  const at = function (snake) { return 'app.runtime.web.at(form.' + f.snake + '_' + snake + ', n)'; };
  rows.controls = f.nested.fields.map(function (g) {
    if (g.structured) _refuse(g.where, 'the pages do not support a nested type inside another one');
    const control = _control(g, false, { value: at(g.snake), c: 'x.' });
    control.at = at(g.snake);
    control.input = f.snake + '_' + g.snake;
    return control;
  });
  rows.first = rows.controls[0].input;
  rows.literal = _literal(f.nested, rows.controls, f.child ? 'id: app.runtime.web.optional_i64("id", ' + at('id') + ')? ?? 0' : '');
  rows.columns = (f.child ? [f.snake + '_id'] : []).concat(rows.controls.map(function (g) { return g.input; }));
  if (f.child) form.inits.push({ snake: f.snake + '_id', value: '["${x.id}" for x in c.' + f.snake + ']' });
  rows.controls.forEach(function (g) { form.inits.push({ snake: g.input, value: '[' + g.ofDomain + ' for x in c.' + f.snake + ']' }); });
  form.fields.push(rows);
  form.rowLists.push(rows);
  form.parts.push({ snake: f.snake, toDomain: 'form.' + f.snake + '_items()?' });
}

/** A list of texts: a <textarea> with one in each line. */
function _linesOf(f, form) {
  const control = { name: f.name, snake: f.snake, label: _sentence(f.name) + ' (one per line)', required: f.minItems > 0, maxlength: 0, textarea: true, listed: true, field: f };
  form.fields.push(control);
  form.inits.push({ snake: f.snake, value: 'app.runtime.web.joined(c.' + f.snake + ')' });
  form.parts.push({ snake: f.snake, toDomain: 'app.runtime.web.text_lines(form.' + f.snake + ')' });
}

/** A form: the controls of the aggregate, or of the input of a command. */
function _form(owner, fields, model) {
  const entity = !owner;
  const form = {
    name: entity ? model.name : owner.name, type: entity ? model.namespace + '.' + model.name : owner.type, to: 'to_' + (entity ? model.folder : owner.snake), entity: entity,
    // fields: the controls; parts: how the fields of the domain are read from them; inits: their values for an aggregate
    fields: [], parts: [], inits: [], rowLists: [], created: false, sent: false, shown: false,
    state: entity && model.lifecycle && !model.lifecycle.optional ? { snake: model.lifecycle.snake, value: '.' + model.lifecycle.initial } : null,
  };
  fields.filter(function (f) { return !f.isState; }).forEach(function (f) {
    const same = entity || model.fields.some(function (x) { return x.name === f.name && x.blood === f.blood && (!f.structured || x.optional === f.optional); });
    const before = form.inits.length;
    if (f.structured) { if (!f.nested) _linesOf(f, form); else if (f.many) _rowsOf(f, form); else _group(f, form); }
    else {
      const control = _control(f, false);
      control.fixed = entity && f.naturalId;
      form.fields.push(control);
      form.parts.push({ snake: f.snake, toDomain: control.toDomain });
      const target = model.fields.filter(function (x) { return x.name === f.name; })[0];
      form.inits.push({ snake: f.snake, value: same && !entity ? _control(target, false).ofDomain : control.ofDomain });
    }
    if (!same) form.inits.splice(before).forEach(function (x) { if (!f.many || !f.nested) form.inits.push({ snake: x.snake, value: '""' }); });
  });
  form.fields.forEach(function (f) { if (_FORM_NAMES.indexOf(f.snake) >= 0) _refuse(f.field.where, 'the name is reserved in the generated pages'); });
  const kind = function (k) { return form.fields.filter(function (f) { return f[k]; }); };
  form.checkboxes = kind('checkbox');
  form.choices = kind('choice');
  form.selects = kind('select');
  form.hasRows = form.rowLists.length > 0;
  form.all = form.fields.concat(form.rowLists.reduce(function (all, x) { return all.concat(x.controls); }, []));
  // the struct, in the order of the page
  form.members = [];
  form.blank = [];
  form.fields.forEach(function (f) {
    if (f.rows) {
      f.columns.forEach(function (c) { form.members.push({ snake: c, type: 'Vec<str> = [],' }); if (f.field.minItems) form.blank.push({ snake: c, value: '[""]' }); });
    } else {
      form.members.push({ snake: f.snake, type: f.checkbox ? 'str = "", // a browser does not send an empty checkbox' : 'str,' });
      form.blank.push({ snake: f.snake, value: '""' });
    }
  });
  if (form.hasRows) {
    form.blank.push({ snake: 'rows_shown', value: '""' });
    form.inits.push({ snake: 'rows_shown', value: '""' });
  }
  form.fixed = form.fields.some(function (f) { return f.fixed; });
  return form;
}

/** A value inside a URL: a text is encoded. */
function _segment(field, value) { return '${' + (field && field.blood === 'str' ? 'app.runtime.web.segment(' + value + ')' : value) + '}'; }

/** Where a command goes after it: `paymentDetails`, `redirect:paymentsList` or `redirect:/customers/{customerId}` of `@ui(onSuccess: ...)`. */
function _goTo(target, web, method, notice, returned) {
  const text = String(target).replace(/^redirect:/, '');
  const key = method.key ? method.key.fields.map(function (f) { return f.snake; }) : [];
  const where = method.where + ' @ui';
  if (text.charAt(0) === '/') {
    return '"' + text.replace(/\{(\w+)\}/g, function (all, name) {
      const snake = _ident(_snake(name));
      const field = (method.key ? method.key.fields : []).concat(web.model.fields).filter(function (f) { return f.snake === snake; })[0];
      if (key.indexOf(snake) >= 0) return _segment(field, snake);
      if (returned && (snake === 'id' || web.model.fields.some(function (f) { return f.snake === snake && !f.optional; }))) return _segment(field, returned + '.' + snake);
      _refuse(where, all + ' of ' + text + ' is not in the key or in the returned ' + web.name);
    }) + '?notice=' + notice + '"';
  }
  if (/List$/.test(text)) return '"' + web.path + '?notice=' + notice + '"';
  if (!/Details$/.test(text)) _refuse(where, text + ' is not a page: use <name>List, <name>Details or a path');
  const values = method.key ? key : web.key.fields.map(function (f) { return returned + '.' + f.snake; });
  return web.byId ? '"' + web.path + '/$' + (method.key ? 'id' : '{' + values[0] + '}') + '?notice=' + notice + '"' : '"${' + web.folder + '_url(' + values.join(', ') + ').as_str()}?notice=' + notice + '"';
}

/** The result of a command in the pages: where it goes, and which errors go to another page. */
function _outcome(method, web, notice, fallback, returned) {
  const ui = method.options.ui || {};
  _keys(ui).forEach(function (k) { if (k !== 'onSuccess' && k !== 'onFailure') _refuse(method.where, '@ui(' + k + ') is not supported in a method'); });
  method.success = _goTo(ui.onSuccess || fallback, web, method, notice, returned);
  method.redirects = _keys(ui.onFailure).filter(function (name) { return /^redirect:/.test(ui.onFailure[name]); }).map(function (name) {
    const error = web.model.errors.filter(function (e) { return e.name === name; })[0];
    if (!error) _refuse(method.where + ' @ui', name + ' is not one of its errors');
    return { any: error.any, goTo: _goTo(ui.onFailure[name], web, method, 'failed', '') };
  });
  method.usesReturned = method.success.indexOf(returned + '.') >= 0;
}

/** What the pages of a service need, or null without `@ui`. */
function webPages(service, zdl) {
  const ui = service.options && service.options.ui;
  if (!ui) return null;
  const where = service.name + ' @ui';
  if (typeof ui !== 'string' || !/^(\/[a-z0-9][a-z0-9_-]*)+$/.test(ui)) _refuse(where, 'it must be a path in lower case, like @ui("/customers")');
  _values(zdl.services).forEach(function (s) {
    const other = s.options && s.options.ui;
    if (s.name !== service.name && typeof other === 'string' && (other === ui || other.indexOf(ui + '/') === 0)) _refuse(where, 'its path contains the one of ' + s.name + ': ' + other);
  });
  const model = aggregate(service, zdl);
  const role = function (r) { return model.methods.filter(function (m) { return m[r]; })[0] || null; };
  const web = {
    path: ui, name: model.name, folder: model.folder, domain: model.namespace, namespace: model.namespace + '.web', service: model.name + 'Web',
    a: /^[aeiou]/.test(_words(model.name)) ? 'an' : 'a', title: _sentence(zdl.entities[model.name].classNamePlural), label: _words(model.name), list: _snake(zdl.entities[model.name].classNamePlural), error: model.error,
    create: role('create'), get: role('get'), update: role('update'), remove: role('remove'), search: role('search'), model: model,
  };
  if (!web.search || !web.get) _refuse(where, 'the pages need a @paginated search method and a get(id) method');
  web.columns = model.sortable.map(function (f) { return _control(f, false); });
  const mapped = (model.criteria ? model.criteria.fields : []).filter(function (f) { return !f.unmapped; }); // a control that finds nothing would mislead
  web.criteria = (mapped.length || !model.criteria ? mapped : model.criteria.fields).map(function (f) { return _control(f, true); });
  web.criteria.forEach(function (f) {
    if (_FORM_NAMES.indexOf(f.snake) >= 0) _refuse(f.field.where, 'the name is reserved in the generated pages');
  });
  if (_LIST_NAMES.indexOf(web.list) >= 0 || _LIST_NAMES.indexOf(web.folder) >= 0) _refuse(model.name, 'the name is reserved in the generated pages');
  const first = web.columns[0]; // the link of the row
  if (!first.required) first.shown = 'app.runtime.web.link_text(' + first.shown + ', c.id)';
  web.forms = [];
  const form = function (input) {
    const known = web.forms.filter(function (f) { return f.name === (input ? input.name : model.name); })[0];
    if (known) return known;
    const made = _form(input, input ? input.fields : model.fields, model);
    web.forms.push(made);
    return made;
  };
  web.key = web.get.key;
  web.byId = web.key === model.idKey;
  web.keyArgs = web.key.fields.map(function (f) { return 'c.' + f.snake; }).join(', ');
  web.keyPath = web.key.fields.map(function (f) { return '/{' + f.snake + '}'; }).join('');
  web.keyUrl = web.key.fields.map(function (f) { return '/' + _segment(f, f.snake); }).join('');
  if (web.byId) web.keyUrl = '/$id';
  web.actions = model.methods.filter(function (m) { return m.action; });
  if (web.create) {
    web.createForm = form(web.create.input);
    web.createForm.created = web.createForm.sent = true;
    _outcome(web.create, web, 'created', web.folder + 'Details', 'made');
  }
  web.editForm = form(web.update ? web.update.input : null);
  web.editForm.shown = true;
  web.editVersion = !!web.update && web.update.ofEntity;
  if (web.editVersion) web.editForm.version = true;
  if (web.update) { web.editForm.sent = true; _outcome(web.update, web, 'saved', web.folder + 'Details', 'saved'); }
  if (web.remove) _outcome(web.remove, web, 'deleted', web.folder + 'List', '');
  const suffixes = ['delete'];
  web.actions = web.actions.map(function (m) {
    const verb = ['post', 'put', 'patch', 'delete'].filter(function (v) { return m.options[v]; })[0];
    const path = verb ? (typeof m.options[verb] === 'string' ? m.options[verb] : m.options[verb].path || '') : '';
    const last = path.split('/').pop();
    m.suffix = last && last.indexOf('{') < 0 ? last : _kebab(m.name).split('-').filter(function (w) { return _kebab(model.name).split('-').indexOf(w) < 0; }).join('-') || _kebab(m.name);
    if (suffixes.indexOf(m.suffix) >= 0) _refuse(m.where, 'the path ' + m.suffix + ' is already used by another method');
    suffixes.push(m.suffix);
    m.label = _sentence(m.suffix);
    m.pascal = _pascal(m.name);
    m.can = m.from.length ? 'can_' + m.fn : '';
    m.canValue = m.guard.replace(/\bfound\./g, 'c.');
    m.form = m.input ? form(m.input) : null;
    if (m.form) m.form.created = m.form.sent = true;
    _outcome(m, web, 'done', m.nothing ? web.folder + 'List' : web.folder + 'Details', 'saved');
    return m;
  });
  [web.update, web.remove].concat(web.actions).forEach(function (m) { if (m && m.key !== web.key) _refuse(m.where, 'the pages need the same key in every method: ' + web.get.where + ' uses ' + web.key.fields.map(function (f) { return f.name; }).join(', ')); });
  web.forms.forEach(function (f) { f.rowLists.forEach(function (x) { x.sent = f.sent; }); });
  const shownEnums = web.forms.reduce(function (all, f) { return all.concat(f.all); }, web.columns.concat(web.criteria)).map(function (f) { return f.field.enumName; });
  web.enums = model.enums.filter(function (e) { return shownEnums.indexOf(e.name) >= 0; });
  web.badge = model.lifecycle ? { label: _sentence(model.lifecycle.name), fn: _snake(model.lifecycle.type), value: model.lifecycle.optional ? 'c.' + model.lifecycle.snake : '.Some(c.' + model.lifecycle.snake + ')' } : null;
  web.states = web.actions.filter(function (m) { return m.can; });
  web.explained = model.errors.filter(function (e) { return e.declared || e.name === 'InvalidState' || e.name === 'AlreadyExists'; }).map(function (e) {
    return { any: e.any, text: e.declared ? _sentence(e.name) + '.' : e.name === 'InvalidState' ? 'The ' + web.label + ' is in a state that does not allow it.' : e.doc };
  });
  web.explains = web.explained.length > 0 || web.actions.length > 0;
  web.showsError = !!web.update || web.actions.length > 0 || web.explains && !!web.remove;
  web.whole = !!web.badge || web.actions.length > 0; // the edit page needs the aggregate, not only the form
  web.hasUrl = !!(web.update || web.remove || web.actions.length);
  web.plainActions = web.actions.some(function (m) { return !m.form; });
  web.sharedForm = !!(web.create && web.createForm === web.editForm);
  web.readOnlyState = !web.update;
  web.criteriaSelects = web.criteria.filter(function (f) { return f.select; });
  web.criteriaChoices = web.criteria.filter(function (f) { return f.choice; });
  web.twoForms = !!(web.create && web.update);
  web.criteria.forEach(function (f) { f.toDomain = f.toDomain.replace(/\bform\./g, 'search.'); f.clone = f.clone.replace('form.', 'search.'); });
  return web;
}

function hasWebPages(service, zdl) { return !!webPages(service, zdl); }

/** All the pages of the project, or null when no service has `@ui`. */
function webSite(zdl) {
  const pages = _values(zdl.services).map(function (s) { return webPages(s, zdl); }).filter(function (w) { return w; });
  return pages.length ? { pages: pages, home: pages[0].path } : null;
}

/** Whether a page has a control of this kind. */
function siteHas(kind, zdl) {
  const site = webSite(zdl);
  return !!site && site.pages.some(function (w) { return w.forms.reduce(function (all, f) { return all.concat(f.all); }, w.columns.concat(w.criteria)).some(function (f) { return f[kind]; }); });
}

/** Whether a form of the pages has a list: of nested values (`rows`) or of texts (`listed`). */
function siteLists(kind, zdl) {
  const site = webSite(zdl);
  return !!site && site.pages.some(function (w) { return w.forms.some(function (f) { return f.fields.some(function (x) { return x[kind]; }); }); });
}

/** Whether a URL of the pages holds a text. */
function siteEncodes(zdl) {
  const site = webSite(zdl);
  return !!site && site.pages.some(function (w) {
    return [w.create, w.update, w.remove].concat(w.actions).filter(function (m) { return m; }).reduce(function (all, m) {
      return all.concat(m.success, m.redirects.map(function (r) { return r.goTo; }));
    }, [w.keyUrl]).some(function (u) { return u.indexOf('web.segment(') >= 0; });
  });
}

function hasWebSite(zdl) { return !!webSite(zdl); }

/** Values for a form, as text. `text` is the expression of the marker field. A list gets one row. */
function _formValues(form, web, marker, text) {
  const list = [];
  const value = function (f) {
    const rule = _both(f.field, null);
    const sample = f.field.text ? _findSample(rule, null) : _sample(f.field, rule, web.model.enums).form;
    if (sample === undefined) return null;
    return f.field.text && f.field.distinct ? _uniqueText(rule) : _dollars(JSON.stringify(sample));
  };
  form.fields.forEach(function (f) {
    if (f.rows) f.controls.forEach(function (g) { const v = value(g); list.push(v && { snake: g.input, value: '[' + v + ']' }); });
    else if (f.listed) list.push({ snake: f.snake, value: '"one"' });
    else { const v = f === marker ? text : value(f); list.push(v && { snake: f.snake, value: v }); }
  });
  if (form.hasRows) list.push({ snake: 'rows_shown', value: '"yes"' });
  return list;
}

/** The data of the tests of the pages, or null: they need the create method, a text that can hold any name and a sample of each pattern. */
function webTest(service, zdl) {
  const web = service ? webPages(service, zdl) : null;
  if (!web || !web.create || web.create.unknown) return null;
  const form = web.createForm;
  const rules = form.fields.map(function (f) { return _both(f.field, null); });
  const marker = form.fields.filter(function (f, k) {
    return f.text && !f.grouped && !f.field.optional && _roomy(rules[k]) && web.columns.some(function (c) { return c.name === f.name; });
  })[0];
  if (!marker) return null;
  web.marker = marker;
  web.samples = _formValues(form, web, marker, 'name.clone()');
  if (web.samples.some(function (x) { return !x || x.value === null; })) return null;
  web.random = web.samples.some(function (x) { return x.value.indexOf('app.testing.') === 0; });
  const wrong = [];
  form.fields.forEach(function (f, k) {
    if (f === marker || f.field.structured || f.grouped || f.field.naturalId || !(f.text || f.number || f.typed)) return;
    if (f.number || f.typed) wrong.push({ snake: f.snake, value: '"!"' });
    rules[k].patterns.forEach(function (p) {
      const text = ['!', ' ', 'a', '0'].filter(function (v) { return !new RegExp(p).test(v) && !(f.field.optional && !v.trim()); })[0];
      if (text) wrong.push({ snake: f.snake, value: '"' + text + '"' });
    });
  });
  web.testUpdate = !!web.update && web.sharedForm && !web.update.guard && !web.update.unknown && !web.update.options.ui && !marker.field.naturalId ? web.update : null;
  web.testCreate = !web.create.options.ui;
  web.testRemove = !!web.remove && !web.remove.options.ui;
  web.incomplete = form.fields.some(function (f) { return f !== marker && !f.checkbox; });
  web.wrong = wrong[0] || null;
  web.rowTest = form.rowLists.filter(function (x) { return !x.field.maxItems || x.field.maxItems > 1; })[0] || null;
  web.finds = web.criteria.some(function (c) { return c.snake === marker.snake; });
  web.firstIsMarker = web.columns[0].name === marker.name;
  // an action that the first state allows, and what the pages show after it
  const state = web.model.lifecycle;
  const start = state ? web.create.to || state.initial : '';
  const steps = !state ? [] : web.actions.filter(function (m) { return m.from.indexOf(start) >= 0 && m.to && m.to !== start && !m.unknown && !m.options.ui && !m.nothing; });
  const step = steps[0];
  if (step) {
    const names = web.model.enums.filter(function (e) { return e.name === state.type; })[0].values;
    const values = step.form ? _formValues(step.form, web, null, '') : [];
    if (values.every(function (v) { return v && v.value !== null; })) {
      web.step = {
        suffix: step.suffix, label: step.label, form: step.form ? step.form.name : '', values: values,
        before: names.filter(function (v) { return v.name === start; })[0].label, after: names.filter(function (v) { return v.name === step.to; })[0].label,
        again: step.from.indexOf(step.to) < 0,
      };
    }
  }
  return web;
}

function hasWebTest(service, zdl) { return !!webTest(service, zdl); }
