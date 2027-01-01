// The Java code of a plan (framework.js): handlers of the controller, records of the views, methods of the mapper, packages.

/** What Controller.java.hbs prints: the key of the pages, a handler for each command, a method for each page with a form, and its rows. */
function javaController(plan, zdl, showRules) {
  const key = _keyCode(plan, zdl);
  const handlers = plan.commands.map(function (command) { return _handler(command, plan, key, zdl, showRules); });
  const moves = handlers.flatMap(function (h) { return h.failures.concat(h.success); });
  const edit = plan.update ? _pageOf(plan.update, plan) : null;
  return {
    service: helpers.naming.asInstanceName(plan.service.name), mapper: helpers.naming.asInstanceName(plan.name) + 'FormMapper',
    key: key, handlers: handlers, views: _formPages(plan).map(function (p) { return _viewMethod(p, plan, zdl); }),
    editView: edit && _viewName(edit), details: uiPage('details', plan), list: uiPage('list', plan),
    rows: _rowHandlers(plan, zdl),
    status: edit && plan.statusField ? javaGetter(plan.statusField) : null,
    hasFlash: moves.some(function (m) { return !m.redirect; }),
    hasSegment: moves.some(function (m) { return m.view.indexOf('segment(') >= 0; }),
    hasNotFound: !!(plan.get && plan.get.isOptional) || plan.commands.some(function (c) { return c.isOptional; }),
  };
}

/** The records of <Name>Views, one for each page. */
function javaViews(plan, zdl) {
  return plan.pages.map(function (page) { return Object.assign({ file: page.file }, javaView(Object.assign({ plan: plan }, page), zdl)); });
}

/** The record of a page: its name and its parameters, `value` for the options of a select. */
function javaView(page, zdl) {
  const plan = page.plan;
  const id = { type: _keyCode(plan, zdl).type, name: 'id' };
  if (page.kind === 'list') {
    const criteria = plan.list.input ? [{ type: plan.list.input, name: 'criteria' }] : [];
    return { name: javaViewName(page), params: criteria.concat({ type: 'Page<' + page.row.type + '>', name: 'page' }, { type: 'String', name: 'sort' }) };
  }
  if (page.kind === 'details') {
    return { name: javaViewName(page), params: [{ type: String(plan.entity.className), name: plan.instance }], id: _keyCode(plan, zdl, 'entity'), hasActions: true };
  }
  const isForm = page.kind === 'form';
  const hasKey = isForm ? !!page.update : page.command.key.length > 0;
  const hasStatus = isForm && hasKey && !!plan.statusField;
  return {
    name: javaViewName(page), hasActions: isForm && hasKey, isNew: isForm && hasKey && !!page.create,
    params: [{ type: javaFormClass(page, plan), name: 'form' }].concat(hasKey ? id : [], { type: 'FormErrors', name: 'errors' },
        hasStatus ? { type: 'String', name: 'status' } : [],
        _selectEnums(page.form).map(function (e) { return { type: 'List<' + e + '>', name: helpers.naming.asInstanceName(e) + 'Options', value: 'List.of(' + e + '.values())' }; })),
  };
}

/** The name of that record: ListView, FormView, EditView, DetailsView, or PauseSubscriptionView for the page of a command. */
function javaViewName(page) {
  return helpers.naming.capitalize(page.kind === 'command' ? page.name : page.isEdit ? 'edit' : page.kind) + 'View';
}

/** A route with its key replaced, wherever it is: `/{id}/pause` -> `/${view.id()}/pause`. */
function javaWithKey(route, key) {
  return String(route).replace(/(\/\{[^}]+\})+/, function () { return key; });
}

/** The services whose pages have a form: those with a mapper. */
function javaMapperPlans(zdl) {
  return uiPlans(zdl).filter(function (plan) { return _formPages(plan).length > 0; });
}

/** The methods of a view that say if its buttons show, one for each action with @transition: { name, from, condition }. */
function javaGuards(plan) {
  return plan.actions.filter(function (action) { return javaGuard(action, plan); }).map(function (action) {
    return {
      name: javaGuard(action, plan), action: action.name, from: action.from.join(' or ') || 'any state',
      condition: action.from.map(function (state) { return '"' + state + '".equals(status())'; }).join(' || ') || 'true',
    };
  });
}

/** `canPauseSubscription`, or null for an action without @transition: its button always shows. */
function javaGuard(action, plan) {
  return action.hasTransition && plan.statusField ? 'can' + helpers.naming.capitalize(action.name) : null;
}

/** The mapper between the forms of a service and what its methods take. */
function javaMapper(plan, zdl) {
  const forms = _formPages(plan);
  const methods = {};
  plan.commands.filter(function (c) { return c.input; }).forEach(function (c) {
    const from = javaFormClass(_pageOf(c, plan), plan);
    methods[_mapperMethod(c) + from] = { name: _mapperMethod(c), from: from, to: c.input, isAggregate: c.isAggregateInput };
  });
  const aggregateForm = forms.filter(function (p) { return p.form.type === plan.entity.name; })[0];
  const refs = aggregateForm ? aggregateForm.form.items.filter(function (i) { return i.kind === 'ref'; }) : [];
  return {
    methods: Object.values(methods), toForm: plan.update ? _toForm(_pageOf(plan.update, plan), plan, zdl) : null, refs: refs, idType: javaIdType(zdl),
    inputs: _distinct(plan.commands.filter(function (c) { return c.input && !c.isAggregateInput; }).map(function (c) { return c.input; })),
    refTypes: _distinct(refs.map(function (r) { return r.type; })),
    hasObjects: forms.some(function (p) { return p.form.types.length > 0; }),
    hasInstant: forms.some(function (p) { return javaHasInstant(p.form); }),
  };
}

/** The enums that the pages of a service use. */
function javaPlanEnums(plan) {
  return _distinct(_formPages(plan).flatMap(function (p) { return _selectEnums(p.form); }));
}

/** A Java string, in one line. */
function javaString(text) {
  return '"' + String(text).replace(/\s+/g, ' ').trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

/** The getter of a field: `getCustomerEmail()`. */
function javaGetter(name) {
  return 'get' + helpers.naming.capitalize(name) + '()';
}

/** True for the model of a module (moduleBasePackage): several of them make one application. */
function javaIsModule(zdl) {
  return !!(zdl.config && zdl.config.moduleBasePackage);
}

/** The package of what all the pages share (FormErrors, LayoutModel...): one for the application, whatever the module and its layout. */
function javaSharedPackage(layout, zdl) {
  if (!javaIsModule(zdl)) {
    return layout.adaptersPackage + '.ui';
  }
  const common = String(layout.commonPackage || '');
  // without basePackage in the ZDL or the command line it stays as "{{basePackage}}": the parent of the module
  const isKnown = common && common.indexOf('{') < 0;
  return (isKnown ? common : String(zdl.config.moduleBasePackage).replace(/\.[^.]+$/, '')) + '.ui';
}

/** The class with the links of the menu: BookingsNav in the module `bookings`, else UiNav. */
function javaNavClass(zdl) {
  return (javaIsModule(zdl) ? helpers.naming.capitalize(String(zdl.config.moduleBasePackage).split('.').pop()) : 'Ui') + 'Nav';
}

// --- Private

function _formPages(plan) {
  return plan.pages.filter(function (p) { return p.kind === 'form' || p.kind === 'command'; });
}

function _distinct(values) {
  return values.filter(function (v, i) { return values.indexOf(v) === i; });
}

// only the fields with a select: an array of an enum is a text, comma separated
function _selectEnums(form) {
  const items = form.types.reduce(function (all, t) { return all.concat(t.items); }, form.items);
  return _distinct(items.filter(function (i) { return i.kind === 'field' && i.field.isEnum; }).map(function (i) { return String(i.field.type); }));
}

// the page with the form of a command
function _pageOf(command, plan) {
  return plan.pages.filter(function (p) {
    return [p.command, p.create, p.update].some(function (c) { return c && c.name === command.name; });
  })[0] || null;
}

// The key in Java: `params` and `args` of a method, `path` its URL and `type` the one of that URL as a value.
// `from` is 'entity' to take it from the aggregate that a command returns
function _keyCode(plan, zdl, from) {
  const fields = plan.key.map(function (k) {
    return { type: k.type || javaIdType(zdl), name: k.name, value: from === 'entity' ? plan.instance + '.' + javaGetter(k.name) : k.name };
  });
  const values = fields.map(function (f) { return f.value; });
  const isText = fields.length > 1 || fields[0].type === 'String' || !plan.natural;
  return {
    type: plan.natural ? 'String' : fields[0].type,
    params: fields.map(function (f) { return f.type + ' ' + f.name; }).join(', '),
    pathParams: fields.map(function (f) { return '@PathVariable ' + f.type + ' ' + f.name; }).join(', '),
    args: values.join(', '),
    path: isText ? values.join(' + "/" + ') : 'String.valueOf(' + values[0] + ')',
  };
}

function _mapperMethod(command) {
  return command.isAggregateInput ? 'toInput' : 'to' + command.input;
}

// The method that fills in the form to edit, from the aggregate: { className, refs }. In an input, `customerId` is the id of the
// relationship `customer`
function _toForm(page, plan, zdl) {
  const names = page.form.items.map(function (i) { return i.name; });
  return {
    className: javaFormClass(page, plan),
    refs: helpers.ui.formModel(plan.entity.name, zdl).items.filter(function (i) { return i.kind === 'ref' && names.indexOf(i.name) >= 0; }),
  };
}

// the method that puts the view of a page with a form in the model and returns its template
function _viewMethod(page, plan, zdl) {
  const view = javaView(Object.assign({ plan: plan }, page), zdl);
  return {
    page: page, method: _viewName(page), record: view.name,
    params: ['Model model'].concat(view.params.filter(function (p) { return !p.value; }).map(function (p) {
      return p.name === 'errors' ? 'BindingResult result' : p.type + ' ' + p.name;
    })).join(', '),
    args: view.params.map(function (p) { return p.value || (p.name === 'errors' ? 'FormErrors.of(result)' : p.name); }).join(', '),
  };
}

function _viewName(page) {
  return page.isEdit ? 'editView' : page.kind === 'form' ? 'formView' : page.name + 'View';
}

// the call to that method, in the order of its parameters. `values` are those of a page that is not new: { id, status }
function _showView(page, plan, form, values, result) {
  const given = values || { id: 'null', status: 'null' };
  const hasKey = page.kind === 'form' ? !!page.update : page.command.key.length > 0;
  const args = ['model', form].concat(hasKey ? given.id : [], result, page.kind === 'form' && hasKey && plan.statusField ? given.status : []);
  return _viewName(page) + '(' + args.join(', ') + ')';
}

// The handlers of a command: { command, open, path, form, params, invalid, call, success, failures }.
// `success` and each of `failures` say where it goes: { redirect, kind, text, view }
function _handler(command, plan, key, zdl, showRules) {
  const page = command.input ? _pageOf(command, plan) : null;
  const hasKey = command.key.length > 0;
  const mapper = helpers.naming.asInstanceName(plan.name) + 'FormMapper';
  const args = (hasKey ? [key.args] : []).concat(page ? mapper + '.' + _mapperMethod(command) + '(form)' : []);
  const shown = page && { id: key.path, status: 'statusOf(' + key.args + ')' };
  const invalid = page && _showView(page, plan, 'form', hasKey ? shown : null, 'result');
  const success = _move(command.navigation.onSuccess, 'message', javaFlash(command, plan, zdl, showRules), command, plan, zdl);
  const needsReturned = !hasKey && command.navigation.onSuccess.page === 'details'
      || command.navigation.onSuccess.parts.some(function (p) { return p.from === 'result'; });
  const handler = {
    command: command, open: page && command.role !== 'update' ? _open(command, page, plan, key) : null, path: command.route, form: page ? { className: javaFormClass(page, plan), name: helpers.naming.asInstanceName(javaFormClass(page, plan)) } : null,
    invalid: invalid, success: success, failures: _failures(command, invalid, plan, zdl),
    call: (needsReturned ? 'var ' + plan.instance + ' = ' : '') + helpers.naming.asInstanceName(plan.service.name) + '.' + command.name
        + '(' + args.join(', ') + ')' + (command.isOptional ? '.orElseThrow(' + plan.name + 'Controller::notFound)' : ''),
  };
  const isForward = handler.failures.concat(success).some(function (m) { return !m.redirect; });
  handler.params = [].concat(
    hasKey ? key.pathParams : [],
    page ? ['@Valid @ModelAttribute("' + handler.form.name + '") ' + handler.form.className + ' form', 'BindingResult result'] : [],
    page || isForward ? 'Model model' : [],
    'RedirectAttributes redirectAttributes').join(', ');
  return handler;
}

// spec:roadmap/ui-navigation#un-r4: first the errors with a page of their own; the others, and a transition that the state does
// not allow, go back to where the command was: its form for a create, else the detail page or the list
function _failures(command, invalid, plan, zdl) {
  const message = 'e.getMessage()';
  const own = command.navigation.onFailure.map(function (f) {
    return Object.assign({ exceptions: f.exceptionName }, _move(f, 'error', message, command, plan, zdl));
  });
  const names = command.navigation.onFailure.map(function (f) { return String(f.exceptionName); });
  const errors = helpers.zdl.methodErrors(command.method).map(function (e) { return String(e.exceptionName); });
  const rest = errors.filter(function (e) { return names.indexOf(e) < 0; });
  if (command.role === 'create') {
    return rest.length === 0 ? own : own.concat({ exceptions: rest.join(' | '), redirect: false, kind: 'error', text: message, view: invalid });
  }
  const back = { page: plan.get ? 'details' : plan.list ? 'list' : null, redirect: true, parts: [] };
  return own.concat(Object.assign({ exceptions: ['IllegalStateException'].concat(rest).join(' | ') }, _move(back, 'error', message, command, plan, zdl)));
}

// { redirect, kind, text, view }: the flash message and what the handler returns. In `redirect:/{club}/desk` Spring fills in the
// variables of the current request
function _move(target, kind, text, command, plan, zdl) {
  const key = _keyCode(plan, zdl, command.key.length > 0 ? null : 'entity');
  // without a list to go to, a command on one aggregate stays in its page
  const page = target.page === null && plan.get && command.key.length > 0 && command.role !== 'delete' ? 'details' : target.page;
  const redirect = target.redirect || target.page === null;
  let view;
  if (page === 'path') {
    view = _pathExpression(target.parts, command, plan);
  } else if (!redirect) { // spec:roadmap/ui-navigation#un-r3
    view = page === 'details' ? plan.get.name + '(' + key.args + ', model)'
        : plan.list.name + '(' + (plan.list.input ? 'new ' + plan.list.input + '(), ' : '') + 'Pageable.ofSize(20), null, null, model)';
  } else if (page === 'details') {
    view = ('"redirect:' + plan.path + javaWithKey(plan.get.route, '/" + ' + key.path + ' + "') + '"').replace(/ \+ ""$/, '');
  } else { // the list; without one, the first create page
    view = '"redirect:' + plan.path + (page === 'list' ? plan.list.route : plan.creates.length > 0 ? plan.creates[0].newRoute : '') + '"';
  }
  return { redirect: redirect, kind: kind, text: text, view: view };
}

// spec:roadmap/ui-navigation#un-r6: "redirect:/customers/" + segment(purchase.getCustomerId())
function _pathExpression(parts, command, plan) {
  const code = parts.map(function (p) {
    if (p.text) {
      return '"' + p.text + '"';
    }
    const name = p.param === command.method.paramId ? 'id' : p.param;
    return p.from === 'base' ? '"{' + p.param + '}"' : 'segment(' + (p.from === 'result' ? plan.instance + '.' + javaGetter(p.param) : name) + ')';
  });
  return ['"redirect:' + code[0].slice(1)].concat(code.slice(1)).join(' + ').replace(/" \+ "/g, '');
}

// the page of a command before it: an empty form, in `/new` or `/{id}/pause`. The edit form is the detail page
function _open(command, page, plan, key) {
  const hasKey = command.key.length > 0;
  return {
    path: command.newRoute || command.route, params: (hasKey ? key.pathParams + ', ' : '') + 'Model model',
    view: _showView(page, plan, 'form', hasKey ? { id: key.path } : null, 'null'),
    // a collection that needs one row opens with it
    rows: page.form.items.filter(function (i) { return i.kind === 'rows' && i.validations.minlength; }),
  };
}

// add and remove a row: one handler for each collection of a page with a form
function _rowHandlers(plan, zdl) {
  return _formPages(plan).flatMap(function (page) {
    const className = javaFormClass(page, plan);
    return page.form.items.filter(function (i) { return i.kind === 'rows'; }).map(function (row) {
      return {
        row: row, path: uiRowsRoute(page, row), className: className, form: helpers.naming.asInstanceName(className),
        method: page.kind === 'form' && !page.isEdit ? row.name : page.name + helpers.naming.capitalize(row.name),
        getter: javaGetter(row.name), view: _showView(page, plan, 'form', null, 'null'),
      };
    });
  });
}
