// Which screens this set makes of a service with @ui, and how they are called. Read this file first.
// To change one function, write it again in a file loaded after this one (README.md, "Change the screens").
// Only data here: the Blood code of the pages is in web.js.
// spec:flows/template-sets#ts-r14

// --- What can be customised

/** What a method is: list, create, get, delete, update, action, or other (no screen), as when only the system calls it. */
function uiMethodRole(method, service, zdl) {
  const options = method.options || {};
  const onlySystem = options.listener && !options.ui && !helpers.zdl.httpOption(method);
  return onlySystem ? 'other' : helpers.zdl.methodRole(method, service, zdl);
}

/**
 * The path of a method, without the one of @ui: the key and the action, `/{id}/pause`. The list and the first create have none.
 * A form of a browser only sends POST, so a delete has its action too: `/{id}/delete`. The variables of the key go together and in the
 * same order: `/view/{year}/{code}` is valid too.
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
  const key = _key(method, service, zdl).map(function (k) { return '/{' + k.name + '}'; }).join('');
  const hasSuffix = /[^/}]\/?$/.test(helpers.zdl.httpPath(method));
  return role === 'get' || (role === 'update' && isMain && !hasSuffix) ? key : key + action;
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

/** The control of a field: select, checkbox, number, date, textarea, text... An optional Boolean is a `choice`: yes, no or empty. */
function uiControlKind(field) {
  const kind = helpers.ui.controlKind(field);
  return kind === 'checkbox' && !(field.validations || {}).required ? 'choice' : kind;
}

/** The fields in the table of a list: the texts of the aggregate; all the simple fields of an output, made for this list. */
function uiColumns(method, service, zdl) {
  const simple = Object.values(_rowType(method, service, zdl).fields).filter(function (f) { return !f.isArray && !_type(f.type, zdl); });
  if (String(method.returnType) !== String(_entity(service, zdl).name)) {
    return simple;
  }
  const withoutStatus = simple.filter(function (f) { return String(f.name) !== _statusField(service, zdl); });
  const texts = withoutStatus.filter(function (f) { return f.type === 'String'; });
  return texts.length > 0 ? texts : withoutStatus;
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

/**
 * The links of the menu: the list of each service, else its first create page. A service with neither is not there.
 * It does not read the plans: for an application of several modules, `zdl` is the model of one of them as it is written.
 */
function uiMenu(zdl) {
  return helpers.ui.services(zdl).flatMap(function (service) {
    const list = _main('list', service, zdl);
    const create = _main('create', service, zdl);
    if (!list && !create) {
      return [];
    }
    const route = list ? uiRoute(list, service, zdl) : uiRoute(create, service, zdl) || '/new';
    return [{ title: list ? uiTitle(list, service, zdl) : _serviceTitle(service, zdl), path: String(service.options.ui) + route }];
  });
}

/**
 * All about a service with @ui.
 * name      the service without `Service`
 * path      its @ui path, and `pathVars`, the names of its variables
 * key       the fields of the key of its pages: the id, or the natural id
 * list, get, update, creates, actions, commands   its methods by role (`_planMethod`); `actions` are buttons, deletes included
 * pages     the files of its screens: list, form (create and edit the aggregate), details (read only), command (one form each).
 *           `form` of a page has its fields, as `ui.formModel` gives them; the one to edit is `editForm`, when the update takes an input
 */
function uiPlan(service, zdl) {
  const entity = _entity(service, zdl);
  const methods = Object.values(service.methods).map(function (m) { return _planMethod(m, service, zdl); });
  const ofRole = function (role) { return methods.filter(function (m) { return m.role === role; }); };
  const keyed = methods.filter(function (m) { return m.key.length > 0; });
  const plan = {
    service: service, name: _serviceName(service), title: _serviceTitle(service, zdl),
    path: String(service.options.ui), pathVars: _variables(service.options.ui),
    folder: _fileName(entity.name) + '/web',
    entity: entity, instance: String(entity.instanceName), label: _entityLabel(service, zdl), statusField: _statusField(service, zdl),
    key: _pagesKey(keyed, service),
    list: ofRole('list')[0] || null, get: ofRole('get')[0] || null, update: ofRole('update')[0] || null, creates: ofRole('create'),
    actions: methods.filter(function (m) { return m.role === 'action' || m.role === 'delete'; }),
  };
  plan.commands = plan.creates.concat(plan.update || [], plan.actions);
  plan.pages = _pages(plan, zdl);
  return plan;
}

// --- Private

function _planMethod(method, service, zdl) {
  const role = _screenRole(method, service, zdl);
  const isCommand = ['create', 'update', 'delete', 'action'].indexOf(role) >= 0;
  const hasScreen = role !== 'other';
  const entityName = String(_entity(service, zdl).name);
  const item = {
    name: String(method.name), method: method, role: role,
    input: method.parameter ? String(method.parameter) : null, isAggregateInput: String(method.parameter) === entityName,
    key: hasScreen && method.paramId ? _key(method, service, zdl) : [],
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
    item.from = helpers.zdl.transitionFrom(method);
    item.newRoute = role === 'create' ? item.route || '/new' : null;
  }
  return item;
}

function _pages(plan, zdl) {
  const pages = [];
  const add = function (kind, name, title, data) {
    pages.push(Object.assign({ kind: kind, service: plan.service, name: name, file: plan.folder + '/' + _fileName(name), title: title }, data));
  };
  const create = plan.creates.filter(function (c) { return c.isAggregateInput; })[0] || null;
  if (plan.list) {
    const criteria = plan.list.input ? helpers.ui.formModel(plan.list.input, zdl).items.filter(function (i) { return i.kind === 'field'; }) : [];
    add('list', plan.instance + 'List', plan.list.title, { criteria: criteria, columns: uiColumns(plan.list.method, plan.service, zdl) });
  }
  if (create || plan.update) {
    const edited = plan.update ? plan.update.input : plan.entity.name;
    add('form', plan.instance + 'Form', null, {
      form: helpers.ui.formModel(plan.entity.name, zdl), editForm: helpers.ui.formModel(edited, zdl), create: create, update: plan.update,
    });
  }
  if (plan.get && !plan.update) {
    add('details', plan.instance + 'Details', plan.get.title, { form: helpers.ui.formModel(plan.entity.name, zdl) });
  }
  plan.commands.filter(function (c) { return c.input && c !== create && c !== plan.update; }).forEach(function (c) {
    add('command', c.name, c.title, { form: helpers.ui.formModel(c.input, zdl), command: c });
  });
  return pages;
}

function _rowType(method, service, zdl) {
  const type = _type(method.returnType, zdl);
  if (!type) {
    throw new Error('@ui of ' + service.name + '.' + method.name + ': it returns ' + method.returnType + '[], and the rows of a page must be an entity or an output');
  }
  return type;
}

// the key of a method with id: the id, or its natural id fields
function _key(method, service, zdl) {
  if (!method.naturalId) {
    return [{ name: 'id' }];
  }
  const fields = helpers.zdl.naturalIdFields(_entity(service, zdl));
  if (fields.length === 0) {
    throw new Error('@ui of ' + service.name + '.' + method.name + '(@natural id): ' + _entity(service, zdl).name + ' has no @naturalId field');
  }
  return fields.map(function (f) { return { name: String(f.name) }; });
}

// all the pages of a service have the same key
function _pagesKey(keyed, service) {
  const names = function (m) { return m.key.map(function (k) { return k.name; }).join(', '); };
  keyed.forEach(function (m) {
    if (names(m) !== names(keyed[0])) {
      throw new Error('@ui of ' + service.name + ': ' + keyed[0].name + ' takes (' + names(keyed[0]) + ') and ' + m.name + ' takes (' + names(m)
          + '); a service that mixes id and @natural id is not supported');
    }
  });
  return keyed.length > 0 ? keyed[0].key : [{ name: 'id' }];
}

// the method whose page is the list, the detail or the edit form of the service, or whose page is `/new`. The edit form is the
// detail page with its controls, so without a get there is no edit form
function _main(role, service, zdl) {
  const found = Object.values(service.methods).filter(function (m) {
    return uiMethodRole(m, service, zdl) === role && !(role === 'list' && m.paramId);
  });
  if (role !== 'update') {
    return found[0];
  }
  const ofAggregate = found.filter(function (m) { return m.parameter === _entity(service, zdl).name; });
  return _main('get', service, zdl) ? ofAggregate[0] || found[0] : undefined;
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

// `pauseSubscription` is the file `pause_subscription`, as all the ones of Blood
function _fileName(name) {
  return helpers.naming.words(name).join('_').toLowerCase();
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

function _type(name, zdl) {
  return zdl.entities[name] || (zdl.outputs || {})[name] || (zdl.inputs || {})[name] || null;
}

// @ui("/{club}/desk") -> ['club']
function _variables(path) {
  return (String(path).match(/\{([^}]+)\}/g) || []).map(function (v) { return v.slice(1, -1); });
}
