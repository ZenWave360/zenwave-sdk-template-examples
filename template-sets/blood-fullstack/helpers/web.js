// The Blood code of the pages: what framework.js says of the screens, joined with the domain and the commands of `aggregate` (model.js).
// The pages call the same commands as the REST API, and know nothing about openapi.yml.

const _FORM_NAMES = ['page', 'notice', 'page_url', 'rows', 'rows_shown'];
const _LIST_NAMES = ['search', 'total', 'page', 'pages', 'previous', 'next'];
const _WEB = 'app.runtime.web.';

const _TYPED = { 'app.runtime.Date': ['date', 'a date'], 'app.runtime.Instant': ['datetime', 'a date and a time'], 'app.runtime.Decimal': ['decimal', 'a number'], 'app.runtime.Uuid': ['uuid', 'a UUID'] };

/** A text inside the HTML of a page, which is a Blood text of `"""`. The template escapes its HTML. */
function pageText(text) { return bloodDollars(String(text).replace(/\\/g, '\\\\')); }

/** A text as a literal of Blood. */
function bloodText(text) { return bloodDollars(JSON.stringify(String(text))); }

function _label(field) { return helpers.naming.humanize(field.name); }

/** The kind of control that the page draws. The type of the field says how its text is read, so `uiControlKind` only chooses between the ones of its type. */
function _kind(field, inSearch, at) {
  if (field.enumName) return 'select';
  if (_TYPED[field.blood]) return _TYPED[field.blood][0];
  const asked = uiControlKind(field.source);
  // a browser does not send an empty checkbox: in a row, in a group or in a search nobody would know
  if (field.blood === 'bool') return at || inSearch || asked === 'choice' ? 'choice' : 'checkbox';
  if (field.blood !== 'str') return 'number';
  return asked === 'textarea' && !inSearch ? 'textarea' : 'text';
}

/** The value of a field of the domain, `c.name`, as the text that a page shows. */
function _shown(field, c) {
  const some = field.optional ? c : '.Some(' + c + ')';
  if (field.enumName) return snakeName(field.enumName) + '_label(' + some + ')';
  if (field.blood === 'bool') return _WEB + 'yes_no(' + some + ')';
  return field.optional ? _WEB + 'text_of(' + c + ')' : field.blood === 'str' ? c + '.clone()' : '"${' + c + '}"';
}

/** A field as a control. `at` says where its value is, when it is not a field of the form and of the aggregate. */
function _control(field, inSearch, at) {
  const optional = field.optional;
  const kind = _kind(field, inSearch, at);
  const special = field.enumName ? ['select', 'one of the options'] : _TYPED[field.blood];
  const value = at ? at.value : 'form.' + field.snake;
  const text = kind === 'textarea' ? _WEB + 'lines(' + value + ')' : value;
  const parsed = special ? _WEB + 'typed("' + field.name + '", ' + value + ', ' + field.blood + (kind === 'datetime' ? '.parse_local(' : '.parse(') + value + (kind === 'datetime' ? '' : '.trim()') + '), "' + special[1] + '")?'
    : field.blood === 'str' ? '' : _WEB + 'optional_' + field.blood + '("' + field.name + '", ' + value + ')?';
  const c = (at ? at.c : 'c.') + field.snake;
  const result = {
    name: field.name, snake: field.snake, label: _label(field) + (kind === 'datetime' ? ' (UTC)' : ''), required: !optional && kind !== 'checkbox' && (field.blood !== 'str' || field.minlength > 0 || !!field.pattern && !new RegExp(field.pattern).test('')),
    maxlength: field.maxlength, clone: value + '.clone()',
    toDomain: field.blood === 'str' ? (optional ? _WEB + 'optional_text(' + text + ')' : kind === 'textarea' ? text : value + '.clone()')
      : optional ? parsed : kind === 'checkbox' ? parsed + ' ?? false' : _WEB + 'filled("' + field.name + '", ' + parsed.slice(0, -1) + '?)?',
    ofDomain: kind === 'datetime' ? (optional ? 'if ' + c + ' is .Some(v) { v.local_text() } else { "" }' : c + '.local_text()') : optional ? _WEB + 'text_of(' + c + ')' : field.blood === 'str' ? c + '.clone()' : '"${' + c + '}"',
    shown: _shown(field, c), enumFn: field.enumName ? snakeName(field.enumName) : '', typed: !!special, field: field,
  };
  ['text', 'textarea', 'number', 'checkbox', 'choice', 'select', 'date', 'datetime', 'decimal', 'uuid'].forEach(function (k) { result[k] = k === kind; });
  return result;
}

/** The fields of a struct literal of a nested type, from its controls. */
function _literal(nested, controls, id) { return nested.type + ' { ' + (id ? [id] : []).concat(controls.map(function (g) { return g.field.snake + ': ' + g.toDomain; })).join(', ') + ' }'; }

/** One nested value: its controls in a <fieldset>, with names like `address_street`. */
function _group(f, form) {
  const inner = f.nested.fields.map(function (g) {
    if (g.structured) refuse(g.where, 'the pages do not support a nested type inside another one');
    const name = f.snake + '_' + g.snake;
    const control = _control(g, false, { value: 'form.' + name, c: f.optional ? 'x.' : 'c.' + f.snake + '.' });
    control.snake = name;
    control.grouped = true;
    control.required = control.required && !f.optional;
    return control;
  });
  inner[0].opens = _label(f);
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
  const rows = { rows: true, form: form.name, name: f.name, snake: f.snake, label: _label(f), one: helpers.naming.humanize(f.nested.name, 'lower'), type: form.name + f.pascal + 'Row', child: f.child, field: f, itemType: f.nested.type };
  const at = function (snake) { return 'app.runtime.web.at(form.' + f.snake + '_' + snake + ', n)'; };
  rows.controls = f.nested.fields.map(function (g) {
    if (g.structured) refuse(g.where, 'the pages do not support a nested type inside another one');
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
  const control = { name: f.name, snake: f.snake, label: _label(f) + ' (one per line)', required: f.minItems > 0, maxlength: 0, textarea: true, listed: true, field: f };
  form.fields.push(control);
  form.inits.push({ snake: f.snake, value: 'app.runtime.web.joined(c.' + f.snake + ')' });
  form.parts.push({ snake: f.snake, toDomain: 'app.runtime.web.text_lines(form.' + f.snake + ')' });
}

/** The fields of the domain that a form or a page shows, in its order: `items` are the ones of `ui.formModel`. */
function _shownFields(items, fields) {
  return items.map(function (item) { return fields.filter(function (f) { return f.name === item.name; })[0]; });
}

/** A form: the controls of the aggregate, or of the input of a command. */
function _form(owner, fields, model) {
  const entity = !owner;
  const form = {
    name: entity ? model.name : owner.name, type: entity ? model.namespace + '.' + model.name : owner.type, to: 'to_' + (entity ? model.folder : owner.snake), entity: entity,
    file: model.folder + '/web/' + snakeName((entity ? model.name : owner.name) + 'Fields'), namespace: model.namespace + '.web', label: entity ? model.label : helpers.naming.humanize(owner.name, 'lower'),
    // fields: the controls; parts: how the fields of the domain are read from them; inits: their values for an aggregate
    fields: [], parts: [], inits: [], rowLists: [], created: false, shown: false,
    state: entity && model.lifecycle && !model.lifecycle.optional ? { snake: model.lifecycle.snake, value: '.' + model.lifecycle.initial } : null,
  };
  fields.forEach(function (f) {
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
  form.fields.forEach(function (f) { if (_FORM_NAMES.indexOf(f.snake) >= 0) refuse(f.field.where, 'the name is reserved in the generated pages'); });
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

/** What the page to read an aggregate shows, all as text: the simple values, and then each group, list of texts and table. */
function _details(fields, model) {
  const details = { type: model.name + 'Details', values: [], sections: [], members: [], rowTypes: [], enums: [] };
  const valueOf = function (f, c, snake) {
    if (f.structured) refuse(f.where, 'the pages do not support a nested type inside another one');
    if (f.enumName) details.enums.push(f.enumName);
    return { snake: snake, label: _label(f), shown: _shown(f, c + f.snake), field: f };
  };
  const add = function (v, shown) { details.members.push({ snake: v.snake, type: 'str', value: shown }); return v; };
  fields.forEach(function (f) {
    if (!f.structured) { const v = valueOf(f, 'c.', f.snake); details.values.push(add(v, v.shown)); return; }
    if (!f.nested) {
      details.sections.push({ listed: true, label: _label(f), snake: f.snake });
      details.members.push({ snake: f.snake, type: 'Vec<str>', value: 'c.' + f.snake + '.clone()' });
      return;
    }
    if (!f.many) {
      details.sections.push({ group: true, label: _label(f), values: f.nested.fields.map(function (g) {
        const v = valueOf(g, f.optional ? 'x.' : 'c.' + f.snake + '.', f.snake + '_' + g.snake);
        return add(v, f.optional ? 'if c.' + f.snake + ' is .Some(x) { ' + v.shown + ' } else { "" }' : v.shown);
      }) });
      return;
    }
    const row = { type: details.type + f.pascal, label: helpers.naming.humanize(f.name, 'lower'), values: f.nested.fields.map(function (g) { return valueOf(g, 'x.', g.snake); }) };
    details.rowTypes.push(row);
    details.sections.push({ rows: true, label: _label(f), snake: f.snake, values: row.values });
    details.members.push({ snake: f.snake, type: 'Vec<' + row.type + '>', value: '[' + row.type + ' { ' + row.values.map(function (v) { return v.snake + ': ' + v.shown; }).join(', ') + ' } for x in c.' + f.snake + ']' });
  });
  return details;
}

// ---------------------------------------------------------------- addresses

/** A value inside a URL: a text is encoded. */
function _segment(field, value) { return '${' + (field && field.blood === 'str' ? _WEB + 'segment(' + value + ')' : value) + '}'; }

/** A name of the model inside a path of Blood: `{firstName}` is `{first_name}`. */
function _pathOf(path) { return path.replace(/\{(\w+)\}/g, function (all, name) { return '{' + bloodIdent(snakeName(name)) + '}'; }); }

/** The same path as the text of a URL, with the values of the key. */
function _urlOf(path, key) {
  return path.replace(/\{(\w+)\}/g, function (all, name) {
    const field = key.fields.filter(function (f) { return f.snake === name; })[0];
    return _segment(field, name);
  });
}

/** Where a command goes after it, from `uiNavigation`. `returned` is the variable with the aggregate that it returns, or ''. */
function _goTo(target, web, method, notice, returned) {
  const query = '?notice=' + notice + '"';
  const key = method.key ? method.key.fields : [];
  if (target.page === 'list') return '"' + web.listPath + query;
  if (target.page === 'details') {
    const values = web.key.fields.map(function (f) { return method.key ? f.snake : returned + '.' + f.snake; });
    return '"${' + web.urlFn + '(' + values.join(', ') + ').as_str()}' + query;
  }
  return '"' + target.parts.map(function (part) {
    if (part.text) return bloodDollars(part.text);
    const snake = bloodIdent(snakeName(part.param));
    const field = key.concat(web.model.fields).filter(function (f) { return f.snake === snake; })[0];
    if (part.from === 'key') return _segment(field, snake);
    if (field && (field.optional || field.structured)) refuse(method.where + ' @ui', '{' + part.param + '} is optional in ' + web.name + ', so it may have no value for the path');
    return _segment(field, returned + '.' + snake);
  }).join('') + query;
}

/** The message of an error that a page explains. */
function _explanation(e, label) {
  return e.declared ? helpers.naming.humanize(e.name) + '.' : e.name === 'InvalidState' ? 'The ' + label + ' is in a state that does not allow it.' : e.doc;
}

/**
 * A command of the plan as the code of a page: its command of the domain, its routes, its form, its functions and where it goes.
 * The functions of the first create and of the edit form have a fixed name; the others have the one of the command.
 */
function _command(planned, web, formOf) {
  const m = Object.assign({}, web.model.methods.filter(function (x) { return x.name === planned.name; })[0]);
  const isFirst = web.plan.creates[0] === planned;
  const isUpdate = web.plan.update === planned;
  keysOf(m.options.ui).forEach(function (k) { if (k !== 'onSuccess' && k !== 'onFailure') refuse(m.where, '@ui(' + k + ') is not supported in a method'); });
  m.role = planned.role;
  m.label = planned.label;
  m.submit = planned.submit;
  m.title = planned.title;
  m.confirm = planned.confirm;
  m.done = planned.done;
  m.notice = m.name;
  m.isCreate = planned.role === 'create';
  m.isUpdate = isUpdate;
  m.form = planned.input ? formOf(m.input) : null;
  if (m.form && !isUpdate) m.form.created = true;
  // an action with the aggregate as its form starts with its current values, and its version
  m.filled = !!m.form && m.form.entity && !!m.key && !isUpdate;
  if (m.filled) m.form.shown = true;
  m.path = web.path + _pathOf(planned.route);
  m.formPath = m.isCreate ? web.path + planned.newRoute : m.path;
  m.pascal = helpers.naming.capitalize(m.name);
  m.handler = isFirst ? 'create' : isUpdate ? 'update' : m.fn;
  m.formFn = isFirst ? 'new_form' : m.fn + '_form';
  m.pageFn = isFirst ? 'new_page' : m.fn + '_page';
  m.pageType = (isFirst ? 'New' + web.name : m.pascal) + 'Page';
  // its address: the one of the page of the aggregate, a function of its own, or a text when it has no key
  m.ownUrl = !!m.key && m.path !== web.path + web.detailsPath;
  m.urlFn = m.ownUrl ? m.fn + '_url' : web.urlFn;
  m.urlField = m.ownUrl ? m.fn + '_url' : 'url';
  m.url = m.key ? _urlOf(m.path, m.key) : m.path;
  // its parameters, and the values of its key before the other ones of a call
  m.keyParams = m.key ? m.key.params : '';
  m.keyArgs = m.key ? m.key.args + ', ' : '';
  m.httpParams = (m.key ? [m.key.params] : []).concat(m.form ? ['form: ' + m.form.name + 'Form'] : []).join(', ');
  m.call = web.domain + '.' + m.fn + '(' + (m.key ? [m.key.args] : []).concat(m.form ? ['form.' + m.form.to + '()?'] : []).join(', ') + ')?';
  m.can = m.from.length ? 'can_' + m.fn : '';
  m.canValue = m.guard.replace(/\bfound\./g, 'c.');

  const to = planned.navigation;
  m.success = _goTo(to.onSuccess, web, m, m.notice, 'saved');
  m.usesReturned = m.success.indexOf('saved.') >= 0;
  // an error that goes to another page; the details without `redirect:` are that page again, with the message
  m.redirects = [];
  m.forwards = [];
  to.onFailure.forEach(function (x) {
    const error = web.model.errors.filter(function (e) { return e.name === x.error; })[0];
    if (x.redirect || x.page === 'list') m.redirects.push({ any: error.any, goTo: _goTo(x, web, m, 'failed', '') });
    else if (m.form && !isUpdate) m.forwards.push({ any: error.any, status: error.status, text: bloodText(_explanation(error, web.label)) });
  });
  return m;
}

/** What the pages of a service need: the plan of framework.js, as Blood code. */
function webPlan(plan, zdl) {
  const where = plan.service.name + ' @ui';
  if (!/^(\/[a-z0-9][a-z0-9_-]*)+$/.test(plan.path)) refuse(where, 'it must be a path in lower case, like @ui("/customers")');
  helpers.ui.services(zdl).forEach(function (s) {
    const other = String(s.options.ui);
    if (s.name !== plan.service.name && (other === plan.path || other.indexOf(plan.path + '/') === 0)) refuse(where, 'its path contains the one of ' + s.name + ': ' + other);
  });
  const model = aggregate(plan.service, zdl);
  if (!plan.list || !plan.get) refuse(where, 'the pages need a list method, without a key, and a get(id) method');
  const search = model.methods.filter(function (m) { return m.name === plan.list.name; })[0];
  const get = model.methods.filter(function (m) { return m.name === plan.get.name; })[0];
  if (!search.list) refuse(search.where, 'the pages need a list that returns ' + model.name + '[]');
  const list = uiPage('list', plan);
  const web = {
    plan: plan, model: model, name: model.name, folder: model.folder, domain: model.namespace, namespace: model.namespace + '.web', service: model.name + 'Web', error: model.error,
    path: plan.path, listPath: plan.path + plan.list.route, detailsPath: _pathOf(plan.get.route), title: plan.list.title, label: plan.label,
    list: snakeName(plan.entity.classNamePlural), search: search, get: get, key: get.key, urlFn: model.folder + '_url',
  };
  web.keyArgs = web.key.fields.map(function (f) { return 'c.' + f.snake; }).join(', ');
  web.url = web.path + _urlOf(web.detailsPath, web.key);

  web.columns = list.columns.map(function (c) { return _control(model.fields.filter(function (f) { return f.name === c.name; })[0], false); });
  if (model.lifecycle && !web.columns.some(function (f) { return f.name === model.lifecycle.name; })) web.columns.push(_control(model.fields.filter(function (f) { return f.isState; })[0], false));
  if (!web.columns.length) refuse(where, 'the list has no columns');
  const first = web.columns[0]; // the link of the row
  if (!first.required) first.shown = _WEB + 'link_text(' + first.shown + ', c.id)';
  const criteria = list.criteria.map(function (c) { return model.criteria.fields.filter(function (f) { return f.name === c.name; })[0]; });
  const mapped = criteria.filter(function (f) { return !f.unmapped; }); // a control that finds nothing would mislead
  web.criteria = (mapped.length ? mapped : criteria).map(function (f) { return _control(f, true); });
  web.criteria.forEach(function (f) {
    if (_FORM_NAMES.indexOf(f.snake) >= 0) refuse(f.field.where, 'the name is reserved in the generated pages');
    f.toDomain = f.toDomain.replace(/\bform\./g, 'search.');
    f.clone = f.clone.replace('form.', 'search.');
  });
  web.criteriaSelects = web.criteria.filter(function (f) { return f.select; });
  web.criteriaChoices = web.criteria.filter(function (f) { return f.choice; });
  if (_LIST_NAMES.indexOf(web.list) >= 0 || _LIST_NAMES.indexOf(web.folder) >= 0) refuse(model.name, 'the name is reserved in the generated pages');

  // one form for each type: two commands with the same input share it
  web.forms = [];
  const items = function (type) {
    const pages = plan.pages.filter(function (p) { return p.form && (p.form.type === type || p.editForm && p.editForm.type === type); });
    return (pages[0].form.type === type ? pages[0].form : pages[0].editForm).items;
  };
  const formOf = function (input) {
    const name = input ? input.name : model.name;
    const known = web.forms.filter(function (f) { return f.name === name; })[0];
    if (known) return known;
    const made = _form(input, _shownFields(items(name), input ? input.fields : model.fields), model);
    web.forms.push(made);
    return made;
  };
  const planned = function (c) { return _command(c, web, formOf); };
  web.creates = plan.creates.map(planned);
  web.update = plan.update ? planned(plan.update) : null;
  web.actions = plan.actions.map(planned);
  web.sent = web.creates.concat(web.actions);
  web.commands = web.creates.concat(web.update || [], web.actions);
  const paths = [];
  web.commands.forEach(function (m) {
    if (m.key && m.key !== web.key) refuse(m.where, 'the pages need the same key in every method: ' + web.get.where + ' uses ' + web.key.fields.map(function (f) { return f.name; }).join(', '));
    if (paths.indexOf(m.path) >= 0) refuse(m.where, 'the path ' + m.path + ' is already used by another method');
    paths.push(m.path);
  });

  if (web.update) {
    web.editForm = web.update.form;
    web.editForm.shown = true;
    web.editVersion = web.update.ofEntity;
  } else web.details = _details(_shownFields(uiPage('details', plan).form.items, model.fields), model);
  web.pageFn = web.update ? 'edit_page' : 'details_page';
  web.pageTitle = web.update ? web.update.title : plan.get.title;
  web.pageType = (web.update ? 'Edit' + web.name : web.name + 'Details') + 'Page';
  const urls = web.actions.concat(web.update || []);
  web.ownUrls = urls.filter(function (m) { return m.ownUrl; });
  web.links = web.ownUrls.map(function (m) { return { name: m.urlField, fn: m.urlFn }; });
  if (urls.some(function (m) { return !m.ownUrl; })) web.links.unshift({ name: 'url', fn: web.urlFn });
  web.states = web.actions.filter(function (m) { return m.can; });

  web.explained = model.errors.filter(function (e) { return e.declared || e.name === 'InvalidState' || e.name === 'AlreadyExists'; })
    .map(function (e) { return { any: e.any, text: bloodText(_explanation(e, web.label)) }; });
  web.explains = web.explained.length > 0 || web.actions.length > 0;
  web.showsError = !!web.update || web.actions.length > 0;
  web.badge = model.lifecycle ? { label: helpers.naming.humanize(model.lifecycle.name), fn: snakeName(model.lifecycle.type), value: model.lifecycle.optional ? 'c.' + model.lifecycle.snake : '.Some(c.' + model.lifecycle.snake + ')' } : null;
  web.whole = !web.update || !!web.badge || web.states.length > 0; // the page needs the aggregate, not only the form
  web.refuses = web.actions.some(function (m) { return !m.form || m.forwards.length; });
  web.loads = web.whole || web.refuses || web.actions.some(function (m) { return m.filled; });

  // the messages: the ones of its commands, and of the commands of other services that may come here
  web.notices = web.commands.map(function (m) { return { name: m.notice, text: bloodText(m.done) }; });
  helpers.ui.services(zdl).forEach(function (s) {
    if (s.name !== plan.service.name) valuesOf(s.methods).filter(function (m) { return m.options && m.options.ui && uiMethodRole(m, s, zdl) !== 'other'; }).forEach(function (m) {
      if (uiNavigation(m, s, zdl).onSuccess.page === 'path' && !web.notices.some(function (x) { return x.name === m.name; })) web.notices.push({ name: m.name, text: bloodText(uiDone(m, s, zdl)) });
    });
  });

  const chosen = web.forms.reduce(function (all, f) { return all.concat(f.all); }, web.criteria).map(function (f) { return f.field.enumName; });
  const read = web.columns.map(function (f) { return f.field.enumName; }).concat(web.details ? web.details.enums : [], web.badge ? [model.lifecycle.type] : []);
  web.enums = model.enums.filter(function (e) { return chosen.concat(read).indexOf(e.name) >= 0; }).map(function (e) { return Object.assign({ chosen: chosen.indexOf(e.name) >= 0 }, e); });
  return web;
}

/** A page of `uiPages` with what its template draws: `web`, all of its service, and its `command`, `create` or `update`. */
function webPage(page, zdl) {
  const web = webPlan(page.plan, zdl);
  const ofPlan = function (planned) { return planned ? web.commands.filter(function (m) { return m.name === planned.name; })[0] : null; };
  return { web: web, command: ofPlan(page.command), create: ofPlan(page.create), update: ofPlan(page.update) };
}

/** The forms of the pages, each one once: the controls of an aggregate or of an input. */
function webForms(zdl) { return _webPlans(zdl).flatMap(function (w) { return w.forms; }); }

function _webPlans(zdl) { return uiPlans(zdl).map(function (plan) { return webPlan(plan, zdl); }); }

/** All the pages of the project, or null when no service has `@ui`. The section application-blood writes this function again (application.js). */
function webSite(zdl) {
  const pages = _webPlans(zdl);
  const menu = uiMenu(zdl);
  return pages.length ? { pages: pages, menu: menu, home: menu[0].path } : null;
}

/** Whether a form of the pages, or a search, has a control of this kind. */
function siteHas(kind, zdl) {
  return _webPlans(zdl).some(function (w) { return w.forms.reduce(function (all, f) { return all.concat(f.all); }, w.criteria).some(function (f) { return f[kind]; }); });
}

/** Whether a form of the pages has a list: of nested values (`rows`) or of texts (`listed`). */
function siteLists(kind, zdl) { return webForms(zdl).some(function (f) { return f.fields.some(function (x) { return x[kind]; }); }); }

/** Whether a URL of the pages holds a text. */
function siteEncodes(zdl) {
  return _webPlans(zdl).some(function (w) {
    return w.commands.reduce(function (all, m) { return all.concat(m.url, m.success, m.redirects.map(function (r) { return r.goTo; })); }, [w.url]).some(function (u) { return u.indexOf('web.segment(') >= 0; });
  });
}

function hasWebSite(zdl) { return !!webSite(zdl); }
