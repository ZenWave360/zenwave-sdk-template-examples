// The code of `<service>-form.ts`: the state of each form, all strings, and how it is read from a request, filled from the
// domain and converted to the input of a command. The fields come from `ui.formModel`; the types of the domain, from
// nodejs-rest-api (values.js and model.js).

/**
 * What a service needs of its forms:
 * types     the state types, one for each aggregate, input and nested type that a page edits (`_formType`)
 * tops      those of them that are a whole form, sent by the browser
 * prefills  the forms of a command that start with the values of the aggregate
 * guards    the actions that only some states allow
 * criteria  the fields of the search, each with its conversion
 * and what the file imports: domain, enums, parsers, fields
 */
function formsOf(plan, zdl) {
  const types = {};
  const pages = plan.pages.filter(function (p) { return p.form && p.kind !== 'details'; });
  pages.forEach(function (page) {
    const isShown = page.kind === 'form' ? !!page.update : formIsWholeAggregate(page);
    [_topType(page.form)].concat(page.form.types).forEach(function (type, index) {
      if (index > 0) _checkNested(type);
      types[type.type] = types[type.type] || _formType(type, plan, zdl);
      types[type.type].isShown = types[type.type].isShown || isShown;
      types[type.type].isTop = types[type.type].isTop || index === 0;
      types[type.type].isNested = types[type.type].isNested || index > 0;
    });
  });
  const list = plan.pages.filter(function (p) { return p.kind === 'list'; })[0];
  const result = {
    types: Object.values(types), tops: Object.values(types).filter(function (t) { return t.isTop; }),
    prefills: pages.filter(_isPrefilled).map(function (page) { return _prefill(page, plan, zdl); }),
    guards: plan.actions.filter(function (a) { return formGuard(a, plan); }).map(function (a) { return _guard(a, plan); }),
    criteria: list ? list.criteria.map(function (i) { return { name: i.name, write: _criterion(i, list) }; }) : [], list: list || null,
    criteriaType: list && list.criteria.length > 0 ? plan.list.input : null,
  };
  return Object.assign(result, _imports(result, plan, zdl));
}

/** The name of the function that says if an action can be done, or null when any state is valid. */
function formGuard(action, plan) {
  return plan.statusField && action.from.length > 0 ? 'can' + helpers.naming.capitalize(action.name) : null;
}

/** The function that fills the form of a command from the aggregate, or null: then it starts empty. */
function formPrefill(page) {
  if (formIsWholeAggregate(page)) {
    return 'to' + page.form.type + 'Form';
  }
  return _isPrefilled(page) ? 'to' + helpers.naming.capitalize(page.name) + 'Form' : null;
}

/** True for a command with id whose input is the aggregate itself. */
function formIsWholeAggregate(page) {
  return page.kind === 'command' && page.command.isAggregateInput && page.command.hasId;
}

/** The function that converts a form to what its command takes: the write model of an aggregate, or the input. */
function formWriter(page) {
  const command = page.command || page.update || page.create;
  return 'to' + page.form.type + (command.isAggregateInput ? 'Write' : '');
}

/** True when a nested type has something that may not be converted. */
function formHasIssues(type) {
  return type.isOwned || type.fields.some(function (f) { return /\bissues\b/.test(f.nestedWrite); });
}

/** True when the list page has something to ask: criteria or pages. */
function formHasSearch(forms) {
  return !!forms.list && (forms.list.isPaginated || forms.criteria.length > 0);
}

/** A value of the domain as the text of a control: `String(ticket.priority)`, `''` for none. */
function formText(field, source) {
  const value = source + '.' + field.name;
  if (field.isArray) {
    return value + ".join(', ')";
  }
  const hasNull = _isNullable(field);
  if (field.isEnum) {
    const name = _enum(field) + 'Name(' + value + ')';
    return hasNull ? value + " == null ? '' : " + name : name;
  }
  if (tsType(field) === 'string') {
    return hasNull ? value + " ?? ''" : value;
  }
  return hasNull ? value + " == null ? '' : String(" + value + ')' : 'String(' + value + ')';
}

// --- Private

const _FORM_TYPES = ['String', 'TextBlob', 'LocalDate', 'BigDecimal', 'Integer', 'Long', 'Float', 'Double', 'Boolean'];

function _isNullable(field) {
  return / \| null$/.test(tsValueType(field));
}

function _topType(form) {
  return { type: form.type, items: form.items };
}

function _checkNested(type) {
  type.items.filter(function (i) { return i.kind === 'rows'; }).forEach(function (i) {
    throw new Error('form of ' + type.type + ': ' + i.name + ' is a collection inside a nested type, and node-ssr-htmx has no control for it');
  });
}

// { name, state, domain, instance, hasVersion, isOwned, fields: [{ name, state, empty, read, show, write }] }
function _formType(type, plan, zdl) {
  const isAggregate = type.type === String(plan.entity.name);
  const isOwned = isAggregate ? false : ownedRows(plan.entity, zdl).some(function (r) { return String(r.entity.name) === type.type; });
  const instance = helpers.naming.asInstanceName(type.type);
  return {
    name: type.type, state: type.type + 'FormState', domain: type.type + (isAggregate ? 'Write' : isOwned ? 'Draft' : ''), instance: instance,
    isAggregate: isAggregate, isOwned: isOwned, isShown: false, isTop: false, isNested: false, writer: 'to' + type.type + (isAggregate ? 'Write' : ''),
    meta: _meta(type.items, '  '),
    items: type.items, fields: type.items.map(function (i) { return _formField(i, type, instance, isAggregate, zdl); }),
  };
}

function _formField(item, type, instance, isAggregate, zdl) {
  const source = instance + '.' + item.name;
  const path = function (isTop) { return isTop ? "'" + item.name + "'" : '`${path}.' + item.name + '`'; };
  const field = { name: item.name };
  if (item.kind === 'ref') {
    throw new Error('form of ' + type.type + ': ' + item.relationship + ' is another aggregate, and nodejs-rest-api does not store the relationship. Use a field with its id, `' + item.name + ' Long`');
  }
  if (item.kind === 'object') {
    return Object.assign(field, {
      state: item.type + 'FormState', empty: 'empty' + item.type + 'Form()', read: 'read' + item.type + '(group(form.' + item.name + '))',
      show: source + ' == null ? empty' + item.type + 'Form() : to' + item.type + 'Form(' + source + ')',
      write: (item.required ? '' : 'isBlank(form.' + item.name + ') ? null : ') + 'write' + item.type + '(issues, ' + path(true) + ', form.' + item.name + ')',
      nestedWrite: (item.required ? '' : 'isBlank(form.' + item.name + ') ? null : ') + 'write' + item.type + '(issues, ' + path(false) + ', form.' + item.name + ')',
    });
  }
  if (item.kind === 'rows') {
    const index = '`' + item.name + '.${index}`';
    return Object.assign(field, {
      state: item.type + 'FormState[]', empty: item.validations.minlength ? '[empty' + item.type + 'Form()]' : '[]',
      read: 'rows(form.' + item.name + ').map(read' + item.type + ')', show: '(' + source + ' ?? []).map(to' + item.type + 'Form)',
      write: 'form.' + item.name + '.map((row, index) => write' + item.type + '(issues, ' + index + ', row))',
    });
  }
  if (!item.field.isEnum && _FORM_TYPES.indexOf(String(item.field.type)) < 0) {
    throw new Error('form of ' + type.type + ': nodejs-rest-api has no ' + item.field.type + ' (' + item.name + ')');
  }
  if (item.field.isEnum && item.field.isArray) {
    throw new Error('form of ' + type.type + ': nodejs-rest-api does not store an array of enums (' + item.name + ')');
  }
  const isRequired = !_isNullable(item.field); // also in an optional object, when something of it was filled in
  return Object.assign(field, {
    state: 'string', empty: "''", read: 'text(form.' + item.name + ')', show: formText(item.field, instance),
    write: _write(item, isRequired, path(true), zdl), nestedWrite: _write(item, isRequired, path(false), zdl),
  });
}

// the value of the domain for a control: what cannot be converted adds an issue, and then the value does not matter
function _write(item, isRequired, path, zdl) {
  const value = 'form.' + item.name;
  if (item.kind === 'values') {
    const list = 'splitValues(' + value + ')';
    return tsType(item.field) === 'string[]' ? list : list + '.map((value) => ' + _convert(item.field, 'value', true, path, zdl) + ')';
  }
  return _convert(item.field, value, isRequired, path, zdl);
}

function _convert(field, value, isRequired, path, zdl) {
  const parse = function (name, other) { return name + '(issues, ' + path + ', ' + value + ', ' + isRequired + ')' + (isRequired ? ' ?? ' + other : ''); };
  if (field.isEnum) {
    const first = Object.values(zdl.enums[field.type].values)[0].name;
    return 'parseEnum(issues, ' + path + ', ' + value + ', ' + _enum(field) + "FromName, '" + enumNames(field.type, zdl) + "', " + isRequired + ') ?? ' + (isRequired ? field.type + '.' + first : 'null');
  }
  if (field.type === 'Boolean') return value + " === 'true'";
  if (field.type === 'LocalDate') return parse('parseDate', "''");
  if (field.type === 'BigDecimal') return parse('parseDecimal', "''");
  return tsPrimitive(field.type) === 'number' ? parse('parseNumber', '0') : isRequired ? value : 'blankToNull(' + value + ')';
}

// a criterion that is not valid is left out of the search
function _criterion(item, page) {
  const value = 'search.' + item.name;
  const field = item.field;
  if (field.isEnum) return _enum(field) + 'FromName(' + value + ') ?? null';
  if (field.type === 'Boolean') return value + " === '' ? null : " + value + " === 'true'";
  if (field.type === 'LocalDate') return "parseDate([], '" + item.name + "', " + value + ', false)';
  if (field.type === 'BigDecimal') return "parseDecimal([], '" + item.name + "', " + value + ', false)';
  if (tsPrimitive(field.type) === 'number') return "parseNumber([], '" + item.name + "', " + value + ', false)';
  return page.isPaginated ? 'blankToNull(' + value + ')' : value + '.trim()';
}

function _isPrefilled(page) {
  return page.kind === 'command' && page.command.isUpdate && page.command.hasId && !page.command.isAggregateInput;
}

function _prefill(page, plan, zdl) {
  const fields = page.form.items.filter(function (i) {
    const other = plan.entity.fields[i.name];
    return i.field && other && other.type === i.field.type && !!other.isArray === !!i.field.isArray;
  });
  return {
    name: formPrefill(page), state: page.form.type + 'FormState', empty: 'empty' + page.form.type + 'Form()', label: page.title,
    fields: fields.map(function (i) { return { name: i.name, field: plan.entity.fields[i.name], show: formText(plan.entity.fields[i.name], plan.instance) }; }),
  };
}

function _guard(action, plan) {
  const type = String(plan.entity.fields[plan.statusField].type);
  return { name: formGuard(action, plan), label: action.title, type: type, from: action.from.map(function (state) { return type + '.' + state; }) };
}

// the label of each control and its HTML constraints, as the code of an object
function _meta(items, indent) {
  return items.map(function (item) {
    const v = item.validations;
    const label = "label: '" + helpers.naming.humanize(item.name) + (item.kind === 'values' ? ' (comma separated)' : '') + "'";
    if (item.kind === 'rows') {
      return indent + item.name + ': { ' + [label, v.maxlength ? 'maxItems: ' + v.maxlength.value : null].filter(Boolean).join(', ')
          + ', fields: {\n' + _meta(item.items, indent + '  ') + '\n' + indent + '} },';
    }
    if (item.kind === 'object') {
      return indent + item.name + ': { ' + label + ', fields: {\n' + _meta(item.items, indent + '  ') + '\n' + indent + '} },';
    }
    return indent + item.name + ': { ' + [label].concat(item.kind === 'values' ? [] : _constraints(item)).join(', ') + ' },';
  }).join('\n');
}

const _TEXT_KINDS = ['text', 'textarea', 'email', 'password', 'tel', 'url', 'search'];

function _constraints(item) {
  const v = item.validations;
  const kind = String(uiControlKind(item.field));
  const isText = _TEXT_KINDS.indexOf(kind) >= 0;
  const isNumber = kind === 'number' || kind === 'decimal';
  return [
    item.required && kind !== 'checkbox' ? 'required: true' : null,
    isText && v.minlength ? 'minLength: ' + v.minlength.value : null, isText && v.maxlength ? 'maxLength: ' + v.maxlength.value : null,
    isText && kind !== 'textarea' && v.pattern ? "pattern: '" + v.pattern.value + "'" : null,
    isNumber && v.min ? 'min: ' + v.min.value : null, isNumber && v.max ? 'max: ' + v.max.value : null,
    item.field.isEnum && kind === 'select' ? 'options: enumOptions(' + item.field.type + ')' : null,
    kind === 'decimal' ? "type: 'number', step: 'any'" : null,
    ['decimal', 'text', 'textarea', 'select', 'checkbox'].indexOf(kind) < 0 ? "type: '" + kind + "'" : null,
  ].filter(Boolean);
}

function _enum(field) {
  return helpers.naming.asInstanceName(field.type);
}

// the names that the file imports, found in its code
function _imports(forms, plan, zdl) {
  const shown = forms.types.filter(function (t) { return t.isShown; });
  const code = forms.types.flatMap(function (t) {
    return [t.meta].concat(t.fields.map(function (f) { return [f.read, t.isTop ? f.write : '', t.isNested ? f.nestedWrite : ''].join(' '); }));
  }).concat(
    shown.flatMap(function (t) { return t.fields.map(function (f) { return f.show; }); }),
    forms.prefills.flatMap(function (p) { return p.fields.map(function (f) { return f.show; }); }),
    forms.guards.flatMap(function (g) { return g.from; }), forms.criteria.map(function (c) { return c.write; })).join(' ');
  const has = function (name) { return new RegExp('\\b' + name + '\\b').test(code); };
  const needsAggregate = forms.guards.length > 0 || forms.prefills.length > 0 || shown.some(function (t) { return t.isAggregate; });
  return {
    enums: Object.keys(zdl.enums).map(function (name) {
      const instance = helpers.naming.asInstanceName(name);
      return { name: name, names: [name, instance + 'FromName', instance + 'Name'].filter(has) };
    }).filter(function (e) { return e.names.length > 0; }),
    parsers: ['blankToNull', 'group', 'isBlank', 'parseDate', 'parseDecimal', 'parseEnum', 'parseNumber', 'rows', 'splitValues', 'text'].filter(function (name) {
      return has(name) || (name === 'text' && (formHasSearch(forms) || forms.types.some(function (t) { return t.isAggregate || t.isOwned; })))
          || (name === 'parseNumber' && forms.types.some(function (t) { return t.isAggregate || t.isOwned; }));
    }).concat(forms.tops.length > 0 ? 'unflatten' : []),
    domain: [].concat(
      needsAggregate ? String(plan.entity.name) : [], forms.criteriaType || [], forms.list && forms.list.isPaginated ? ['PageRequest', 'Sort', 'SortDirection', 'SortField'] : [],
      forms.types.flatMap(function (t) { return t.isShown && t.name !== String(plan.entity.name) ? [t.name, t.domain] : [t.domain]; }))
      .filter(function (name, i, all) { return all.indexOf(name) === i; }).sort(),
    hasOptions: has('enumOptions'), hasNested: forms.types.some(function (t) { return t.isNested; }),
  };
}
