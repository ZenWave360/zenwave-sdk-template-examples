// Which screens this set makes of a service with @ui, and how they are called. Read this file first.
// To change one function, write it again in a file loaded after this one (README.md, "Change the screens").
// Only data here: the code of the forms is in forms.js, the one of the routes and the pages in tsx.js.
// spec:flows/template-sets#ts-r14

// --- What can be customised

/** What a method is: list, create, get, delete, update, action, or other (no screen), as when only the system calls it. */
function uiMethodRole(method, service, zdl) {
  const options = method.options || {};
  const onlySystem = options.listener && !options.ui && !helpers.zdl.httpOption(method);
  return onlySystem ? 'other' : helpers.zdl.methodRole(method, service, zdl);
}

/**
 * The path of a method, without the one of @ui: the id and the action, `/{id}/pause`. The list and the first create have none.
 * Every command is a POST, the only thing that a form can send without JavaScript, so a delete has its action too.
 */
function uiRoute(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  const isMain = _isMain(method, role, service, zdl);
  const action = '/' + helpers.zdl.actionName(method, service, zdl);
  if (role === 'list' || (role === 'create' && isMain)) {
    return '';
  }
  if (role === 'create') {
    return '/new' + action;
  }
  return role === 'get' || (role === 'update' && isMain) ? '/{id}' : '/{id}' + action;
}

/** The text of the button of a method: its name without the aggregate, `Pause`. */
function uiLabel(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  if (role === 'create' && /^create(?![a-z])/.test(method.name)) {
    return 'New ' + _entityLabel(service, zdl);
  }
  return role === 'update' && _isMain(method, role, service, zdl) ? 'Save' : helpers.naming.humanize(helpers.zdl.actionName({ name: method.name }, service, zdl));
}

/** The text of the button that sends the form of a method: `Save` to create, else the one of its button. */
function uiSubmit(method, service, zdl) {
  return uiMethodRole(method, service, zdl) === 'create' ? 'Save' : uiLabel(method, service, zdl);
}

/** The title of the page of a method: `Subscriptions`, `Subscription`, `Edit subscription`, `Pause subscription`. */
function uiTitle(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  if (role === 'list') {
    return _serviceTitle(service, zdl);
  }
  if (role === 'get') {
    return helpers.naming.capitalize(_entityLabel(service, zdl));
  }
  if (role === 'update' && _isMain(method, role, service, zdl)) {
    return 'Edit ' + _entityLabel(service, zdl);
  }
  const label = uiLabel(method, service, zdl);
  const isOfAggregate = String(method.name).toLowerCase().indexOf(String(_entity(service, zdl).name).toLowerCase()) >= 0;
  return isOfAggregate && !label.endsWith(' ' + _entityLabel(service, zdl)) ? label + ' ' + _entityLabel(service, zdl) : label;
}

/** The question before a command without a form, or null for none. */
function uiConfirm(method, service, zdl) {
  return uiLabel(method, service, zdl) + ' this ' + _entityLabel(service, zdl) + '?';
}

/** The message after a command. */
function uiDone(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  const done = role === 'update' && _isMain(method, role, service, zdl) ? 'saved' : role === 'delete' ? 'deleted'
      : role === 'create' && /^create(?![a-z])/.test(method.name) ? 'created' : null;
  return done ? helpers.naming.capitalize(_entityLabel(service, zdl)) + ' ' + done : helpers.naming.humanize(method.name) + ': done';
}

/** Where a command goes afterwards: what its @ui says, else the detail page or the list. */
function uiNavigation(method, service, zdl) {
  return helpers.ui.navigation(method, service, zdl, { list: !!_main('list', service, zdl), details: !!_main('get', service, zdl) });
}

/** The control of a field: select, checkbox, number, date, textarea, text... */
function uiControlKind(field) {
  return helpers.ui.controlKind(field);
}

/** The fields in the table of a list, beside its status: the texts of the aggregate, else all its simple fields. */
function uiColumns(method, service, zdl) {
  const entity = _entity(service, zdl);
  if (String(method.returnType) !== String(entity.name)) {
    throw new Error('@ui of ' + service.name + '.' + method.name + ': it returns ' + method.returnType + '[], and the list page of node-ssr-htmx is of ' + entity.name);
  }
  const simple = Object.values(entity.fields).filter(function (f) {
    return !f.isArray && !f.isEntity && String(f.name) !== _statusField(service, zdl);
  });
  const texts = simple.filter(function (f) { return f.type === 'String'; });
  return texts.length > 0 ? texts : simple;
}

// --- What puts it together: it only calls the functions of above

/** The plans of all the services with @ui. */
function uiPlans(zdl) {
  return helpers.ui.services(zdl).map(function (service) { return uiPlan(service, zdl); });
}

/** The pages of a kind, of all the services, each with the `plan` of its service: list, form, details or command. */
function uiPages(kind, zdl) {
  return uiPlans(zdl).flatMap(function (plan) {
    return plan.pages.filter(function (page) { return page.kind === kind; }).map(function (page) { return Object.assign({ plan: plan }, page); });
  });
}

/** The page of a kind of one service, or null: its list, its form or its details. */
function uiPage(kind, plan) {
  return plan.pages.filter(function (page) { return page.kind === kind; })[0] || null;
}

/** The path where a page adds and removes the rows of a collection: `/form/addresses`, or `/form/setOpeningHours/days` of a command. */
function uiRowsRoute(page, row) {
  return '/form/' + (page.command ? page.command.name + '/' : '') + row.name;
}

/** The links of the menu: the list of each service, else its first create page. A service with neither is not there. */
function uiMenu(zdl) {
  return uiPlans(zdl).filter(function (plan) { return plan.list || plan.creates.length > 0; }).map(function (plan) {
    return { title: plan.list ? plan.list.title : plan.title, path: plan.path + (plan.list ? plan.list.route : plan.creates[0].newRoute) };
  });
}

/**
 * All about a service with @ui.
 * name      of its files and functions: the service without `Service`
 * path      its @ui path
 * list, get, update, creates, actions, commands   its methods by role (`_method`); `actions` are buttons, deletes included
 * pages     the files of its screens: list, form (create and edit the aggregate), details (read only), command (one form each)
 */
function uiPlan(service, zdl) {
  const entity = _entity(service, zdl);
  const name = _serviceName(service);
  _checkSupported(service);
  const methods = Object.values(service.methods).map(function (m) { return _method(m, service, zdl); });
  const ofRole = function (role) { return methods.filter(function (m) { return m.role === role; }); };
  const plan = {
    service: service, name: name, title: _serviceTitle(service, zdl),
    path: String(service.options.ui), folder: String(entity.kebabCase) + '/adapters/web', file: helpers.naming.kebabCase(name),
    entity: entity, instance: String(entity.instanceName), label: _entityLabel(service, zdl), statusField: _statusField(service, zdl),
    list: ofRole('list')[0] || null, get: ofRole('get')[0] || null, update: ofRole('update')[0] || null, creates: ofRole('create'),
    actions: methods.filter(function (m) { return m.role === 'action' || m.role === 'delete'; }),
  };
  plan.commands = plan.creates.concat(plan.update || [], plan.actions);
  plan.pages = _pages(plan, zdl);
  return plan;
}

// --- Private

function _method(method, service, zdl) {
  const role = _screenRole(method, service, zdl);
  const isCommand = ['create', 'update', 'delete', 'action'].indexOf(role) >= 0;
  const hasScreen = role !== 'other';
  const entityName = String(_entity(service, zdl).name);
  const item = {
    name: String(method.name), method: method, role: role,
    input: method.parameter ? String(method.parameter) : null, isAggregateInput: String(method.parameter) === entityName,
    hasId: hasScreen && !!method.paramId,
    returnsAggregate: String(method.returnType) === entityName && !method.returnTypeIsArray, isOptional: !!method.returnTypeIsOptional,
  };
  if (!hasScreen) {
    return item;
  }
  item.route = uiRoute(method, service, zdl);
  item.title = uiTitle(method, service, zdl);
  if (isCommand) {
    item.label = uiLabel(method, service, zdl);
    item.submit = uiSubmit(method, service, zdl);
    item.confirm = uiConfirm(method, service, zdl);
    item.done = uiDone(method, service, zdl);
    item.navigation = uiNavigation(method, service, zdl);
    item.hasTransition = !!method.transition;
    item.from = helpers.zdl.transitionFrom(method);
    item.isDanger = role === 'delete' || /^(delete|remove|cancel)(?![a-z])/.test(method.name);
    item.newRoute = role === 'create' ? item.route || '/new' : null;
    item.isUpdate = uiMethodRole(method, service, zdl) === 'update'; // also the second one, with a page of its own
  }
  return item;
}

function _pages(plan, zdl) {
  const pages = [];
  const add = function (kind, name, title, data) {
    pages.push(Object.assign({ kind: kind, service: plan.service, name: name, file: plan.folder + '/views/' + helpers.naming.kebabCase(name), title: title }, data));
  };
  const instance = helpers.naming.asInstanceName(plan.name);
  const create = plan.creates.filter(function (c) { return c.isAggregateInput; })[0] || null;
  if (plan.list) {
    const criteria = plan.list.input ? helpers.ui.formModel(plan.list.input, zdl).items.filter(function (i) { return i.kind === 'field'; }) : [];
    add('list', instance + 'List', plan.list.title, {
      criteria: criteria, isPaginated: helpers.zdl.isMethodPaginated(plan.list.method), columns: uiColumns(plan.list.method, plan.service, zdl),
      label: helpers.naming.humanize(plan.entity.classNamePlural, 'lower'),
    });
  }
  if (create || plan.update) {
    add('form', instance + 'Form', null, { form: helpers.ui.formModel(plan.entity.name, zdl), create: create, update: plan.update });
  }
  if (plan.get && !plan.update) {
    add('details', instance + 'Details', plan.get.title, { form: helpers.ui.formModel(plan.entity.name, zdl) });
  }
  plan.commands.filter(function (c) { return c.input && c !== create && c !== plan.update; }).forEach(function (c) {
    add('command', c.name, c.title, { form: helpers.ui.formModel(c.input, zdl), command: c });
  });
  return pages;
}

// what the backend of this set, nodejs-rest-api, cannot do
function _checkSupported(service) {
  const fail = function (what) { throw new Error('@ui of ' + service.name + what); };
  if (/\{/.test(String(service.options.ui))) {
    fail('("' + service.options.ui + '"): a variable in the path is not supported by node-ssr-htmx');
  }
  Object.values(service.methods).filter(function (m) { return m.naturalId; }).forEach(function (m) {
    fail('.' + m.name + '(@natural id): not supported by node-ssr-htmx, nodejs-rest-api finds only by id');
  });
}

// the method whose page is the list, the detail or the edit form of the service, or whose page is `/new`. The edit form is the
// detail page with its controls: it needs a get, and an update that takes the aggregate. Another update is an action
function _main(role, service, zdl) {
  const entityName = String(_entity(service, zdl).name);
  if (role === 'update' && !_main('get', service, zdl)) {
    return undefined;
  }
  return Object.values(service.methods).filter(function (m) {
    return uiMethodRole(m, service, zdl) === role && !(role === 'list' && m.paramId) && !(role === 'update' && String(m.parameter) !== entityName);
  })[0];
}

function _isMain(method, role, service, zdl) {
  const main = _main(role, service, zdl);
  return !!main && main.name === method.name;
}

// the role of a method for the pages: there is one list, one detail and one edit form; another update is an action, with its own page
function _screenRole(method, service, zdl) {
  const role = uiMethodRole(method, service, zdl);
  const isMain = _isMain(method, role, service, zdl);
  if ((role === 'list' || role === 'get') && !isMain) {
    return 'other';
  }
  return role === 'update' && !isMain ? 'action' : role;
}

// the entity of the service: the first of `for (...)`, or the root of that aggregate
function _entity(service, zdl) {
  const name = service.aggregates[0];
  const aggregate = (zdl.aggregates || {})[name];
  return zdl.entities[aggregate ? aggregate.aggregateRoot : name];
}

// `Customer` of CustomerService, `StaffDesk` of StaffDeskService
function _serviceName(service) {
  return String(service.name).replace(/Service$/, '') || String(service.name);
}

function _serviceTitle(service, zdl) {
  const entity = _entity(service, zdl);
  return helpers.naming.humanize(_serviceName(service) === String(entity.className) ? entity.classNamePlural : _serviceName(service));
}

function _entityLabel(service, zdl) {
  return helpers.naming.humanize(_entity(service, zdl).className, 'lower');
}

// changed only by the transitions: a badge, not a control
function _statusField(service, zdl) {
  const lifecycle = (_entity(service, zdl).options || {}).lifecycle;
  return lifecycle && lifecycle.field ? String(lifecycle.field) : null;
}
