// Which screens this set makes of a service with @ui, and how they are called. Read this file first.
// To change one function, write it again in a file loaded after this one (README.md, "Change the screens").
// Only data here: the Contract and the TypeScript are in contract.js and forms.js.
// spec:flows/template-sets#ts-r14

// --- What can be customised

/** What a method is: list, create, get, delete, update, action, or other (no screen), as when only the system calls it. */
function uiMethodRole(method, service, zdl) {
  const options = method.options || {};
  const onlySystem = options.listener && !options.ui && !helpers.zdl.httpOption(method) && !helpers.zdl.operation(method, zdl);
  return onlySystem ? 'other' : helpers.zdl.methodRole(method, service, zdl);
}

/**
 * The path of the screen of a method, without the one of @ui: `/{id}/pause`, or `/{year}/{code}/pause` with a natural id.
 * Empty for the list, and null for a command without a form: it is a button of the detail.
 */
function uiRoute(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  const isMain = _isMain(method, role, service, zdl);
  const action = '/' + helpers.zdl.actionName(method, service, zdl);
  const key = helpers.ui.key(method, service, zdl).map(function (k) { return '/{' + k.name + '}'; }).join('');
  if (role === 'list' || role === 'get') {
    return role === 'list' ? '' : key;
  }
  if (role === 'create') {
    return isMain ? '/new' : '/new' + action;
  }
  if (!method.parameter) {
    return null;
  }
  return key + (role === 'update' && isMain ? '/edit' : action);
}

/** The text of the button of a method, or of the link to its form: its name without the aggregate, `Pause`. */
function uiLabel(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  if (role === 'create' && /^create(?![a-z])/.test(method.name)) {
    return 'New ' + helpers.ui.aggregateLabel(service, zdl);
  }
  return role === 'update' && _isMain(method, role, service, zdl) ? 'Edit' : helpers.naming.humanize(helpers.zdl.actionName({ name: method.name }, service, zdl));
}

/** The text of the button that sends the form of a method: `Save` to create and to edit, else the one of its button. */
function uiSubmit(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  return role === 'create' || (role === 'update' && _isMain(method, role, service, zdl)) ? 'Save' : uiLabel(method, service, zdl);
}

/** The title of the screen of a method: `Subscriptions`, `Subscription`, `Edit subscription`, `Pause subscription`. */
function uiTitle(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  if (role === 'list') {
    return helpers.ui.serviceTitle(service, zdl);
  }
  if (role === 'get') {
    return helpers.naming.capitalize(helpers.ui.aggregateLabel(service, zdl));
  }
  if (role === 'update' && _isMain(method, role, service, zdl)) {
    return 'Edit ' + helpers.ui.aggregateLabel(service, zdl);
  }
  const label = uiLabel(method, service, zdl);
  const isOfAggregate = String(method.name).toLowerCase().indexOf(String(helpers.ui.aggregate(service, zdl).name).toLowerCase()) >= 0;
  return isOfAggregate && !label.endsWith(' ' + helpers.ui.aggregateLabel(service, zdl)) ? label + ' ' + helpers.ui.aggregateLabel(service, zdl) : label;
}

/** The question before a command without a form, or null to do it at once. */
function uiConfirm(method, service, zdl) {
  return uiLabel(method, service, zdl) + ' this ' + helpers.ui.aggregateLabel(service, zdl) + '?';
}

/** Where a command goes afterwards: what its @ui says, else the detail or the list. Its errors stay on the screen that sent it. */
function uiNavigation(method, service, zdl) {
  return helpers.ui.navigation(method, service, zdl, { list: !!_main('list', service, zdl), details: !!_main('get', service, zdl) });
}

/** The control of a field: select, checkbox, number, date, textarea, text... One that the set does not have is a text. */
function uiControlKind(field) {
  return helpers.ui.controlKind(field);
}

/** The fields in a list, after the one that names the row: the texts of the aggregate; all the simple fields of an output, made for this list. */
function uiColumns(method, service, zdl) {
  const simple = Object.values(_rowType(method, service, zdl).fields).filter(function (f) { return !f.isArray && f.name !== 'id' && !_type(f.type, zdl); });
  if (String(method.returnType) !== String(helpers.ui.aggregate(service, zdl).name)) {
    return simple;
  }
  const withoutStatus = simple.filter(function (f) { return String(f.name) !== helpers.ui.statusField(service, zdl); });
  const texts = withoutStatus.filter(function (f) { return f.type === 'String'; });
  return texts.length > 0 ? texts : withoutStatus;
}

// --- What puts it together: it only calls the functions of above

/** The plans of all the services with @ui. */
function uiPlans(zdl) {
  return helpers.ui.services(zdl).map(function (service) { return uiPlan(service, zdl); });
}

/** The screens of a kind, of all the services, each with the `plan` of its service: list, form, details or command. */
function uiPages(kind, zdl) {
  return uiPlans(zdl).flatMap(function (plan) {
    return plan.pages.filter(function (page) { return page.kind === kind; }).map(function (page) { return Object.assign({ plan: plan }, page); });
  });
}

/** The screen of a kind of one service, or null: its list, its form or its details. */
function uiPage(kind, plan) {
  return plan.pages.filter(function (page) { return page.kind === kind; })[0] || null;
}

/**
 * The links of the first screen: { title, plan, method }. The list of each service; without a list, each of its creates. A service with
 * variables in its path is not there: only a link from another place knows their values.
 */
function uiMenu(zdl) {
  return uiPlans(zdl).filter(function (plan) { return plan.pathVars.length === 0; }).flatMap(function (plan) {
    return (plan.list ? [plan.list] : plan.creates).map(function (m) { return { title: m.title, plan: plan, method: m }; });
  });
}

/**
 * All about a service with @ui.
 * name      of its components: the service without `Service`, so that two services of an aggregate do not share files
 * file      the same in kebab-case: how its files and its ids start
 * path      its @ui path, and `pathVars`, the names of its variables
 * key       the fields of the key of its screens, `[{ name, type }]`: the id, with a null type, or the natural id
 * list, get, update, creates, actions, commands   its methods by role (`_method`); `actions` are on the detail, deletes included
 * pages     its screens: list, details, form (create and edit the aggregate), command (one form each)
 * skipped   the methods without a screen: { name, reason }
 */
function uiPlan(service, zdl) {
  if (typeof service.options.ui !== 'string') {
    throw new Error('@ui of ' + service.name + ': it needs a path, as @ui("/customers")');
  }
  const entity = helpers.ui.aggregate(service, zdl);
  const name = helpers.ui.serviceName(service);
  const methods = Object.values(service.methods).map(function (m) { return _method(m, service, zdl); });
  const ofRole = function (role) { return methods.filter(function (m) { return m.role === role; }); };
  const plan = {
    service: service, name: name, file: helpers.naming.kebabCase(name), path: String(service.options.ui), pathVars: _variables(service.options.ui),
    entity: entity, instance: String(entity.instanceName), label: helpers.ui.aggregateLabel(service, zdl),
    labelMany: helpers.naming.humanize(entity.classNamePlural, 'lower'), statusField: helpers.ui.statusField(service, zdl),
    list: ofRole('list')[0] || null, get: ofRole('get')[0] || null, update: ofRole('update')[0] || null, creates: ofRole('create'),
    actions: methods.filter(function (m) { return m.role === 'action' || m.role === 'delete'; }),
    skipped: methods.filter(function (m) { return m.reason; }).map(function (m) { return { name: m.name, reason: m.reason }; }),
  };
  plan.key = _screensKey(methods.filter(function (m) { return m.role !== 'other' && m.key.length > 0; }), service);
  plan.commands = plan.creates.concat(plan.update || [], plan.actions);
  plan.pages = _pages(plan, zdl);
  return plan;
}

// --- Private

function _method(method, service, zdl) {
  const role = _screenRole(method, service, zdl);
  const entityName = String(helpers.ui.aggregate(service, zdl).name);
  const item = {
    name: String(method.name), method: method, role: role, reason: role === 'other' ? _whyNot(method, service, zdl) || (method.paramId && !_main('get', service, zdl)
        ? 'it would be on the detail, and there is no detail' : 'another method has its screen') : null,
    input: method.parameter ? String(method.parameter) : null, isAggregateInput: String(method.parameter) === entityName, hasId: !!method.paramId,
    returnsAggregate: String(method.returnType) === entityName && !method.returnTypeIsArray,
  };
  if (role === 'other') {
    return item;
  }
  item.operation = helpers.zdl.operation(method, zdl);
  item.key = helpers.ui.key(method, service, zdl);
  item.route = uiRoute(method, service, zdl);
  item.title = uiTitle(method, service, zdl);
  if (role !== 'list' && role !== 'get') {
    item.label = uiLabel(method, service, zdl);
    item.submit = uiSubmit(method, service, zdl);
    item.confirm = item.input ? null : uiConfirm(method, service, zdl) || null;
    item.navigation = uiNavigation(method, service, zdl);
    item.from = helpers.zdl.transitionFrom(method);
    item.isDanger = role === 'delete' || /^(delete|remove|cancel)(?![a-z])/.test(method.name);
  }
  return item;
}

function _pages(plan, zdl) {
  const pages = [];
  const add = function (kind, file, data) { pages.push(Object.assign({ kind: kind, service: plan.service, file: file }, data)); };
  const ofAggregate = plan.creates.concat(plan.update || []).filter(function (c) { return c.isAggregateInput; });
  const create = ofAggregate.filter(function (c) { return c.role === 'create'; })[0] || null;
  const update = ofAggregate.filter(function (c) { return c.role === 'update'; })[0] || null;
  if (plan.list) {
    const criteria = plan.list.input ? helpers.ui.formModel(plan.list.input, zdl).items.filter(function (i) { return i.kind === 'field'; }) : [];
    add('list', plan.file + '-list', { title: plan.list.title, criteria: criteria, row: _row(plan, zdl) });
  }
  if (plan.get) {
    add('details', plan.file + '-detail', { title: plan.get.title });
  }
  if (create || update) {
    add('form', plan.file + '-form', { form: helpers.ui.formModel(plan.entity.name, zdl), commands: [create, update].filter(function (c) { return c; }) });
  }
  plan.commands.filter(function (c) { return c.input && c !== create && c !== update; }).forEach(function (c) {
    add('command', helpers.naming.kebabCase(c.name) + '-form', { title: c.title, form: helpers.ui.formModel(c.input, zdl), commands: [c] });
  });
  return pages;
}

// a row of the list: its type and its columns
function _row(plan, zdl) {
  const method = plan.list.method;
  const type = _rowType(method, plan.service, zdl);
  const isAggregate = String(type.name) === String(plan.entity.name);
  return {
    type: String(type.name), name: isAggregate ? plan.instance : helpers.naming.asInstanceName(type.name),
    columns: uiColumns(method, plan.service, zdl), statusField: isAggregate ? plan.statusField : null,
  };
}

function _rowType(method, service, zdl) {
  const type = _type(method.returnType, zdl);
  if (!type) {
    throw new Error('@ui of ' + service.name + '.' + method.name + ': it returns ' + method.returnType + '[], and the rows of a list must be an entity or an output');
  }
  return type;
}

// @ui("/{club}/desk") -> ['club']
function _variables(path) {
  return (String(path).match(/\{([^}]+)\}/g) || []).map(function (v) { return v.slice(1, -1); });
}

// all the screens of a service have the same key
function _screensKey(keyed, service) {
  const names = function (m) { return m.key.map(function (k) { return k.name; }).join(', '); };
  keyed.forEach(function (m) {
    if (names(m) !== names(keyed[0])) {
      throw new Error('@ui of ' + service.name + ': ' + keyed[0].name + ' takes (' + names(keyed[0]) + ') and ' + m.name + ' takes (' + names(m)
          + '); a service that mixes id and @natural id is not supported');
    }
  });
  return keyed.length > 0 ? keyed[0].key : [{ name: 'id', type: null }];
}

// why a method has no screen, or null. The OpenAPI is how the app calls it: without an operation there is nothing to call
function _whyNot(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  const operation = helpers.zdl.operation(method, zdl);
  if (!operation) {
    return 'no operation in the OpenAPI';
  }
  // of its variables, those of @ui have a value in the URL of the screen, and the others are the key
  const base = _variables(service.options.ui);
  if (_variables(operation.path).filter(function (v) { return base.indexOf(v) < 0; }).length !== helpers.ui.key(method, service, zdl).length) {
    return 'its path in the OpenAPI has other variables than the key and those of @ui';
  }
  if (role === 'other' || (role === 'list' && method.paramId) || (role !== 'list' && role !== 'get' && String(operation.httpMethod) === 'get')) {
    return 'no screen for this kind of method';
  }
  return method.parameter && !_type(method.parameter, zdl) ? 'its input ' + method.parameter + ' has no form' : null;
}

// the method whose screen is the list, the detail or the edit form of the service, or whose path is `/new`
function _main(role, service, zdl) {
  const found = Object.values(service.methods).filter(function (m) {
    return uiMethodRole(m, service, zdl) === role && !_whyNot(m, service, zdl);
  });
  return role === 'update' ? found.filter(function (m) { return m.parameter === helpers.ui.aggregate(service, zdl).name; })[0] || found[0] : found[0];
}

function _isMain(method, role, service, zdl) {
  const main = _main(role, service, zdl);
  return !!main && main.name === method.name;
}

// the role of a method for the screens: there is one list, one detail and one edit form; another update is an action, with its own form.
// What needs an id is on the detail. Without a detail there is only the delete, in the rows of the list
function _screenRole(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  const isMain = _isMain(method, role, service, zdl);
  if (_whyNot(method, service, zdl) || ((role === 'list' || role === 'get') && !isMain)) {
    return 'other';
  }
  if (method.paramId && !_main('get', service, zdl) && !(role === 'delete' && _main('list', service, zdl))) {
    return 'other';
  }
  return role === 'update' && !isMain ? 'action' : role;
}

function _type(name, zdl) {
  return zdl.entities[name] || (zdl.outputs || {})[name] || (zdl.inputs || {})[name] || null;
}
