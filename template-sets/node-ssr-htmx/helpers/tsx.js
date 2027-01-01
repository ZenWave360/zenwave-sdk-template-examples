// The TypeScript code of the routes and the pages (framework.js): URLs, handlers, controls and values.

/** A text as an expression: `'Pause this subscription?'`. */
function tsString(text) {
  return "'" + String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
}

/** A text between two tags: as it is, or `{'...'}` when JSX would read it in another way. */
function tsxText(text) {
  return /[{}<>&]|^\s|\s$/.test(text) ? '{' + tsString(text) + '}' : String(text);
}

/** A text as the value of an attribute, with its quotes. */
function tsxAttribute(text) {
  return /["&\n\\]/.test(text) ? '{' + tsString(text) + '}' : '"' + text + '"';
}

/** A URL, of `tsxUrl`, as the value of an attribute: `"/customers"`, or `{`/customers/${id}`}`. */
function tsxHref(url) {
  return /^'[^'"]*'$/.test(url) ? '"' + url.slice(1, -1) + '"' : '{' + url + '}';
}

/** The route of a page for Fastify: `/subscriptions/:id/pause`. */
function tsxRoute(route, plan) {
  return plan.path + String(route).replace(/\{([^}]+)\}/g, ':$1');
}

/** A URL of the service as an expression: `'/subscriptions/new'`, or with the id, whose code is `id`: `/subscriptions/${props.id}/pause`. */
function tsxUrl(route, id, plan) {
  const url = plan.path + route;
  return /\{/.test(url) ? '`' + url.replace(/\{[^}]+\}/g, '${' + id + '}') + '`' : "'" + url + "'";
}

/** The URL to go to when there is no detail page: the list, without one the first create page, else the home. */
function tsxListUrl(plan) {
  return plan.list ? plan.path + plan.list.route : plan.creates.length > 0 ? plan.path + plan.creates[0].newRoute : '/';
}

/** The URL to go back to from a command, an expression: the detail page, else the list. */
function tsxBackUrl(command, id, plan) {
  return plan.get && command.hasId ? tsxUrl(plan.get.route, id, plan) : "'" + tsxListUrl(plan) + "'";
}

/** The URL where `/` goes: the first link of the menu, or null without one. */
function tsxHome(zdl) {
  const first = uiMenu(zdl)[0];
  return first ? first.path : null;
}

/** The name of the components of a page: `CustomerForm` of `customerForm`. */
function tsxName(page) {
  return helpers.naming.capitalize(page.name);
}

/** The component of a collection of a form: `CustomerFormAddresses`. */
function tsxRowsName(page, row) {
  return tsxName(page) + helpers.naming.capitalize(row.name);
}

/** The items of a form that are a collection. `label` is the one of a row, `isOwned` when they are entities with their id. */
function tsxRows(page) {
  return page.form.items.filter(function (i) { return i.kind === 'rows'; }).map(function (i) {
    return Object.assign({
      variable: helpers.naming.asInstanceName(i.type), label: helpers.naming.humanize(String(i.type).replace(/Input$/, '')),
      isOwned: Object.values(page.plan.entity.relationships || []).some(function (r) { return r.fieldName === i.name && page.form.type === page.plan.entity.name; }),
    }, i);
  });
}

/** The commands of a service as handlers, in order: what each one reads, calls and answers. */
function tsxHandlers(plan) {
  return plan.commands.map(function (command) { return _handler(command, plan); });
}

/** What the file of the routes imports. */
function tsxRoutesImports(plan) {
  const handlers = tsxHandlers(plan);
  const editPages = _editPages(plan);
  const errors = handlers.flatMap(function (h) { return h.failures.map(function (f) { return f.className; }); });
  const some = function (test) { return handlers.some(test); };
  const hasForms = editPages.length > 0;
  const list = plan.pages.filter(function (p) { return p.kind === 'list'; })[0];
  const hasSearch = !!list && (list.isPaginated || list.criteria.length > 0);
  const openPages = handlers.filter(function (h) { return h.page && h.command.role !== 'update'; });
  return {
    errors: [].concat(plan.commands.some(_hasErrors) ? 'CommandError' : [], some(function (h) { return h.command.hasId; }) ? 'ConflictError' : [], 'DomainError', 'InvalidTransitionError'),
    failures: _distinct(errors), hasErrors: plan.commands.some(_hasErrors), hasCommands: handlers.length > 0, hasId: !!plan.get || some(function (h) { return h.command.hasId; }),
    fields: [].concat(hasForms ? ['fieldErrors', 'noErrors'] : []),
    html: [].concat(hasForms || hasSearch ? 'isHtmx' : [], handlers.length > 0 ? 'redirect' : [], list || plan.get || hasForms ? 'sendHtml' : []),
    hasRows: editPages.some(function (p) { return tsxRows(p).length > 0; }),
    forms: _distinct([].concat(
      openPages.map(function (h) { return h.start.replace(/\(.*$/, ''); }), plan.update ? 'to' + plan.entity.name + 'Form' : [],
      editPages.flatMap(function (p) { return ['read' + p.form.type + 'Form', formWriter(p)].concat(tsxRows(p).map(function (r) { return 'empty' + r.type + 'Form'; })); }),
      openPages.map(function (h) { return h.guard; }).filter(Boolean),
      hasSearch ? 'read' + plan.name + 'Search' : [], list && list.criteria.length > 0 ? 'to' + plan.list.input : [], list && list.isPaginated ? 'toPageRequest' : [])).sort(),
    views: plan.pages.map(function (p) {
      const name = tsxName(p);
      const isEdit = p.kind === 'form' || p.kind === 'command';
      return { file: helpers.naming.kebabCase(p.name), names: [].concat(
        isEdit ? [name] : p.kind === 'list' && hasSearch ? [name.replace(/List$/, 'Results')] : [], name + 'Page',
        isEdit ? tsxRows(Object.assign({ plan: plan }, p)).map(function (r) { return tsxRowsName(p, r); }).concat('type ' + name + 'Props') : []) };
    }),
  };
}

/** The pages with a form, each with its plan. */
function tsxEditPages(plan) {
  return _editPages(plan);
}

/** The page of the form of the aggregate: its parts that are not the same to create and to edit it, as expressions. */
function tsxFormParts(page) {
  const byId = function (create, update) { return page.create && page.update ? 'props.id == null ? ' + create + ' : ' + update : page.create ? create : update; };
  const create = page.create || {};
  const update = page.update || {};
  const submits = [create.submit, update.submit].filter(Boolean);
  return {
    title: byId(tsString(create.title), tsString(update.title)),
    action: byId(tsxUrl(create.route || '', 'props.id', page.plan), tsxUrl(update.route || '', 'props.id', page.plan)),
    submit: submits.every(function (s) { return s === submits[0]; }) ? tsxText(submits[0]) : '{' + byId(tsString(create.submit), tsString(update.submit)) + '}',
  };
}

/** True when the page of a form also shows the stored aggregate: its state and its actions. */
function tsxShowsAggregate(page, plan) {
  return !!page.update && (!!plan.statusField || plan.actions.length > 0);
}

/** The button of an action: its `url`, and `guard`, the condition to show it, null when it always shows. `source` is the variable of the aggregate. */
function tsxAction(action, source, plan) {
  const guard = formGuard(action, plan);
  return { url: tsxUrl(action.route, source + '.id', plan), guard: guard ? guard + '(' + source + ')' : null };
}

/**
 * The controls of some items, in order, with the objects flattened: { open, legend } starts the fieldset of an object, { close } ends
 * it, and { code } is one control. `fields`, `name` and `value` are the code of what they are in: `customerFields`, null and `form`, or
 * those of a row.
 */
function tsxControls(items, fields, name, value) {
  const controls = [];
  const add = function (list, fields, path, value) {
    list.forEach(function (i) {
      if (i.kind === 'object') {
        controls.push({ open: true, legend: fields + '.' + i.name + '.label' });
        add(i.items, fields + '.' + i.name + '.fields', path + i.name + '.', value + '.' + i.name);
        controls.push({ close: true });
      } else if (i.kind !== 'rows') {
        const code = name ? '{`' + name + '.' + path + i.name + '`}' : '"' + path + i.name + '"';
        controls.push({ code: '<' + _component(i) + ' {...' + fields + '.' + i.name + '} name=' + code + ' value={' + value + '.' + i.name + '} errors={errors} />' });
      }
    });
  };
  add(items, fields, '', value);
  return controls;
}

/** The names of fields.tsx that a page with a form uses. */
function tsxFormComponents(page) {
  const used = [];
  const add = function (items) {
    items.forEach(function (i) {
      if (i.kind === 'object' || i.kind === 'rows') {
        add(i.items);
        if (i.kind === 'rows') used.push('FieldError', 'RowButton');
      } else {
        used.push(_component(i));
      }
    });
  };
  add(page.form.items);
  return _distinct(['ErrorSummary', 'type FieldErrors'].concat(used, page.update && page.plan.statusField ? 'StatusBadge' : [])).sort(_byName);
}

/** The names of `<service>-form.ts` that a page with a form uses. */
function tsxFormNames(page) {
  const guards = page.update ? page.plan.actions.map(function (a) { return formGuard(a, page.plan); }).filter(Boolean) : [];
  const instance = helpers.naming.asInstanceName(page.form.type);
  return _distinct(guards.concat(page.form.items.length > 0 ? instance + 'Fields' : [], 'type ' + page.form.type + 'FormState')).sort(_byName);
}

/** The names of fields.tsx that the list page uses. */
function tsxListComponents(page) {
  return [].concat(
    page.isPaginated ? 'Pager' : [], page.criteria.length > 0 ? 'SearchInput' : [], tsxHasSort(page) ? 'SortableHeader' : [],
    page.plan.statusField ? 'StatusBadge' : [], tsxHasBoolean(page) ? 'yesNo' : []);
}

/** True when a column of the list sorts it: those of text, in a list by pages. */
function tsxHasSort(page) {
  return page.isPaginated && page.columns.some(function (c) { return c.type === 'String'; });
}

/** The functions of the states that the detail page uses. */
function tsxGuards(plan) {
  return plan.actions.map(function (a) { return formGuard(a, plan); }).filter(Boolean);
}

/** A value as the content of a cell or of a detail: a text. */
function tsxValue(field, source) {
  const value = source + '.' + field.name;
  if (field.type === 'Boolean' && !field.isArray) {
    return "yesNo(" + value + ')';
  }
  const isText = ['String', 'TextBlob', 'LocalDate', 'BigDecimal', 'Integer', 'Long', 'Float', 'Double'].indexOf(String(field.type)) >= 0;
  return isText && !field.isArray ? value : formText(field, source); // JSX writes nothing for null
}

/**
 * The same for a page that is read: { open, legend, condition } and { close } of an object, and { label, value } of each value.
 * `source` is the variable that has them.
 */
function tsxValues(items, source) {
  const values = [];
  items.forEach(function (i) {
    if (i.kind === 'object') {
      const object = source + '.' + i.name;
      values.push({ open: true, legend: helpers.naming.humanize(i.name), condition: object });
      tsxValues(i.items, object).forEach(function (v) { values.push(v); });
      values.push({ close: true });
    } else if (i.kind !== 'rows') {
      values.push({ label: helpers.naming.humanize(i.name), value: tsxValue(i.field, source) });
    }
  });
  return values;
}

/** The columns of a table of rows: { label, value }. The objects of a row are flattened. */
function tsxColumns(items, row) {
  return items.flatMap(function (i) {
    if (i.kind === 'object') {
      const object = row + '.' + i.name;
      return tsxColumns(i.items, object).map(function (c) {
        return { label: helpers.naming.humanize(i.name) + ' ' + c.label.toLowerCase(), value: object + ' && (' + c.value + ')' };
      });
    }
    return i.kind === 'rows' ? [] : [{ label: helpers.naming.humanize(i.name), value: tsxValue(i.field, row) }];
  });
}

/** The state of an aggregate, a text: the name of the enum, or its text. */
function tsxStatus(source, plan) {
  return formText(plan.entity.fields[plan.statusField], source);
}

/** The functions `<enum>Name` that some code of a page calls: `{ name, functionName }`. */
function tsxEnumNames(page, zdl) {
  const plan = page.plan;
  const fields = [];
  const add = function (items) { items.forEach(function (i) { if (i.items) add(i.items); else fields.push(i.field); }); };
  if (page.kind === 'list') page.columns.forEach(function (c) { fields.push(c); });
  if (page.kind === 'details') add(page.form.items);
  if (plan.statusField && (page.kind === 'list' || page.kind === 'details' || page.update)) {
    fields.push(plan.entity.fields[plan.statusField]);
  }
  return _distinct(fields.filter(function (f) { return f && f.isEnum; }).map(function (f) { return String(f.type); }))
    .map(function (type) { return { name: type, functionName: helpers.naming.asInstanceName(type) + 'Name' }; });
}

/** True when a page that is read shows a Boolean. */
function tsxHasBoolean(page) {
  const has = function (items) { return items.some(function (i) { return i.items ? has(i.items) : i.field.type === 'Boolean' && !i.field.isArray; }); };
  return page.kind === 'list' ? page.columns.some(function (c) { return c.type === 'Boolean'; }) : has(page.form.items);
}

// --- Private

function _distinct(values) {
  return values.filter(function (v, i) { return values.indexOf(v) === i; });
}

// `type` names together with the others, as the formatter leaves them
function _byName(a, b) {
  const name = function (n) { return n.replace(/^type /, ''); };
  return name(a) < name(b) ? -1 : 1;
}

function _hasErrors(command) {
  return commandErrors(command.method).length > 0;
}

function _editPages(plan) {
  return plan.pages.filter(function (p) { return p.kind === 'form' || p.kind === 'command'; }).map(function (p) { return Object.assign({ plan: plan }, p); });
}

function _pageOf(command, plan) {
  return _editPages(plan).filter(function (p) {
    return [p.command, p.create, p.update].some(function (c) { return c && c.name === command.name; });
  })[0] || null;
}

/*
 * command      of framework.js
 * page         the page with its form, or null; `start` is the code of that form before it is filled in
 * call         the call to the service; `needsResult` when its value is used
 * success      the code of the URL afterwards, `failures` the errors with a page of their own, `back` where the others go
 * send         the function that shows the form again with the errors, or null
 */
function _handler(command, plan) {
  const page = _pageOf(command, plan);
  const isCreate = command.role === 'create';
  const args = [].concat(command.hasId ? 'id' : [], page ? formWriter(page) + '(form)' : []);
  const success = _target(command.navigation.onSuccess, isCreate ? 'result.id' : 'id', plan);
  const isChecked = command.hasId && command.returnsAggregate; // null when there is none with that id
  const errors = commandErrors(command.method);
  return {
    command: command, page: page, start: page ? _start(page, plan) : null, guard: formGuard(command, plan),
    call: 'service.' + command.name + '(' + args.join(', ') + ')', isChecked: isChecked, needsResult: isChecked || /\bresult\./.test(success),
    success: success, back: tsxBackUrl(command, 'id', plan), hasErrors: errors.length > 0,
    failures: command.navigation.onFailure.map(function (f) {
      return { className: errors.filter(function (e) { return e.name === f.error; })[0].className, url: _target(f, 'id', plan) };
    }),
    send: page ? 'send' + tsxName(page) : null, isFormOfAggregate: !!page && page.kind === 'form',
    changed: 'This ' + plan.label + ' was changed by someone else. ',
  };
}

// the form of a command when its page opens: empty, or with the values of the aggregate
function _start(page, plan) {
  const prefill = page.kind === 'command' && plan.get ? formPrefill(page) : null;
  return prefill ? prefill + '(' + plan.instance + ')' : 'empty' + page.form.type + 'Form()';
}

// spec:roadmap/ui-navigation#un-r1 and #un-r6: the URL of a page, or of a path with the values of its parameters
function _target(target, id, plan) {
  if (target.page === 'details') {
    return tsxUrl(plan.get.route, id, plan);
  }
  if (target.page !== 'path') {
    return "'" + tsxListUrl(plan) + "'";
  }
  const parts = target.parts.map(function (p) {
    return p.text ? p.text : '${encodeURIComponent(String(' + (p.from === 'result' ? 'result.' + p.param : 'id') + '))}';
  }).join('');
  return target.parts.some(function (p) { return p.param; }) ? '`' + parts + '`' : "'" + parts + "'";
}

function _component(item) {
  const kind = item.kind === 'field' ? String(uiControlKind(item.field)) : 'text';
  return kind === 'select' && item.field.isEnum ? 'SelectField' : kind === 'textarea' ? 'TextAreaField' : kind === 'checkbox' ? 'CheckboxField' : 'TextField';
}
