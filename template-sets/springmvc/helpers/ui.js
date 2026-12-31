// UI plan of a @ui service: what each service method becomes (list, get, create, update, action),
// with verb, path, form and guards. Shared by springmvc and springmvc-jte (this file is looked up
// through `include`). See ARCHITECTURE.md ("How it works").

function _words(name) {
  return String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
}

function _capital(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function _uncap(text) {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function _kebab(name) {
  return String(name).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

// the HTTP annotation of a method: { verb: 'GET', path: '/{id}' | null } or null
function _http(method) {
  const options = method.options;
  if (!options) {
    return null;
  }
  const verbs = ['get', 'post', 'put', 'patch', 'delete'];
  for (let i = 0; i < verbs.length; i++) {
    const value = options[verbs[i]];
    if (value !== undefined && value !== null && value !== false) {
      const path = typeof value === 'string' ? value : (typeof value === 'object' ? value.path : null);
      return { verb: verbs[i].toUpperCase(), path: path ? String(path) : null };
    }
  }
  return null;
}

// <action> of a route: the REST path suffix, else the method name without the entity name, kebab-case
function _actionName(method, aggregateName, http) {
  if (http && http.path) {
    const segments = http.path.split('/').filter(function (s) { return s && !/^\{.*\}$/.test(s); });
    if (segments.length > 0) {
      return segments.join('-');
    }
  }
  const stripped = String(method.name).replace(aggregateName, '');
  return _kebab(stripped || method.name);
}

function _states(method) {
  const from = method.transition ? method.transition.from : null;
  if (from === null || from === undefined) {
    return [];
  }
  if (typeof from === 'string') {
    return [from];
  }
  return Array.from(from).map(String);
}

// name of the generated files of a @ui service: the service name without "Service" (StaffDeskService -> StaffDesk),
// so two services of one aggregate do not share them
function _uiName(service) {
  return String(service.name).replace(/Service$/, '') || String(service.name);
}

// views folder: customers for CustomerService, staffDesk for a service not named after its aggregate
function _folder(service, zdl) {
  const name = _uiName(service);
  const aggregate = zdl.entities[service.aggregates[0]];
  return name === String(aggregate.className) ? String(aggregate.instanceNamePlural) : _uncap(name);
}

function _checkFolder(service, zdl) {
  const folder = _folder(service, zdl);
  _uiServices(zdl).forEach(function (other) {
    if (String(other.name) !== String(service.name) && _folder(other, zdl) === folder) {
      throw new Error('@ui: ' + service.name + ' and ' + other.name + ' both write their views in "' + folder + '", rename one');
    }
  });
}

// variables of the @ui path: @ui("/{municipalitySlug}/desk") -> ["municipalitySlug"]
function _pathVars(path) {
  return (String(path).match(/\{([^}]+)\}/g) || []).map(function (v) { return v.slice(1, -1); });
}

// a page of the @ui navigation ("paymentDetails", "redirect:paymentsList"): { redirect, list, details }
function _target(value, plan, method, where) {
  const text = String(value);
  const redirect = text.indexOf('redirect:') === 0;
  const page = redirect ? text.slice('redirect:'.length).trim() : text.trim();
  if (page.charAt(0) === '/') {
    // spec:roadmap/ui-navigation#un-r6: an application path, outside the @ui base; parameters resolved by _resolvePath
    if (!redirect) {
      throw new Error('@ui ' + where + ' of ' + method + ': "' + page + '" is a path, valid only with redirect:');
    }
    return { redirect: true, forward: false, list: false, details: false, path: page };
  }
  const list = page === plan.views + 'List';
  const details = page === plan.instance + 'Details';
  if (!list && !details) {
    throw new Error('@ui ' + where + ' of ' + method + ': unknown page "' + page + '", expected '
        + plan.views + 'List or ' + plan.instance + 'Details');
  }
  if (list && !plan.list) {
    throw new Error('@ui ' + where + ' of ' + method + ': ' + page + ' needs a list method');
  }
  if (details && !plan.get) {
    throw new Error('@ui ' + where + ' of ' + method + ': ' + page + ' needs a get method');
  }
  return { redirect: redirect, forward: !redirect, list: list, details: details };
}

// spec:roadmap/ui-navigation#un-r6: the Java expression of a redirect path, each {param} from the key of the method,
// then (`entity`, onSuccess of a method that returns the aggregate) a field of the returned aggregate, URL-encoded
function _resolvePath(target, item, plan, aggregate, entity, where) {
  const keyNames = item.hasId ? plan.key.map(function (k) { return k.name; }) : [];
  let usesEntity = false;
  const parts = [];
  let rest = target.path;
  let match;
  const re = /\{([^}]+)\}/;
  while ((match = re.exec(rest)) !== null) {
    if (match.index > 0) parts.push('"' + rest.slice(0, match.index) + '"');
    const name = match[1];
    if (keyNames.indexOf(name) >= 0) {
      parts.push('segment(' + name + ')');
    } else if (plan.pathVars.indexOf(name) >= 0) {
      parts.push('"{' + name + '}"'); // Spring's RedirectView fills it in from the current request
    } else if (entity && (name === 'id' || aggregate.fields[name])) {
      parts.push('segment(' + plan.instance + '.get' + _capital(name) + '())');
      usesEntity = true;
    } else {
      throw new Error('@ui ' + where + ' of ' + item.name + ': unknown parameter {' + name + '} in "' + target.path
          + '", expected ' + (keyNames.length ? 'the key of the method (' + keyNames.join(', ') + ')' : 'no key (the method has none)')
          + (entity ? ' or a field of ' + aggregate.name : ''));
    }
    rest = rest.slice(match.index + match[0].length);
  }
  if (rest) parts.push('"' + rest + '"');
  parts[0] = '"redirect:' + parts[0].slice(1); // a path starts with '/': the first part is text
  target.pathExpr = parts.join(' + ');
  target.usesEntity = usesEntity;
  if (parts.length > 1 || target.pathExpr.indexOf('segment(') >= 0) plan.usesSegment = true;
}

// @ui(onSuccess: page, onFailure: { Error: page }) of a command; without it, the default navigation
function _navigation(item, m, plan, aggregate) {
  const ui = m.options ? m.options.ui : null;
  item.onSuccess = null;
  item.onFailure = [];
  item.catchesRest = item.catches;
  if (!ui || typeof ui !== 'object') {
    return;
  }
  if (ui.onSuccess) {
    item.onSuccess = _target(ui.onSuccess, plan, item.name, 'onSuccess');
    if (item.onSuccess.path) {
      _resolvePath(item.onSuccess, item, plan, aggregate, item.returnsAggregate, 'onSuccess');
      // the returned aggregate is assigned to a variable (create always does)
      item.assignsEntity = item.onSuccess.usesEntity && item.kind !== 'create';
    }
  }
  const errors = Array.from(helpers.zdl.methodErrors(m));
  const failures = ui.onFailure || {};
  Object.keys(failures).forEach(function (name) {
    const error = errors.filter(function (e) { return String(e.name) === name; })[0];
    if (!error) {
      throw new Error('@ui onFailure of ' + item.name + ': ' + name + ' is not an error of the method');
    }
    const target = _target(failures[name], plan, item.name, 'onFailure');
    if (target.path) {
      _resolvePath(target, item, plan, aggregate, false, 'onFailure');
    }
    if (target.details && !item.hasId) {
      throw new Error('@ui onFailure of ' + item.name + ': ' + failures[name] + ' needs the id, the method has none');
    }
    target.exceptionName = String(error.exceptionName);
    item.onFailure.push(target);
  });
  // the errors with a page of their own are caught first; the rest keep the default
  const own = item.onFailure.map(function (f) { return f.exceptionName; });
  item.catchesRest = item.catches.split(' | ').filter(function (c) { return own.indexOf(c) < 0; }).join(' | ');
  item.forwards = (!!item.onSuccess && item.onSuccess.forward) || item.onFailure.some(function (f) { return f.forward; });
}

// key of a method with id: [{ name, type, getter }], the id (type of the model) or the @naturalId fields for `@natural id`
function _key(m, aggregate, zdl) {
  if (!m.paramId) {
    return null;
  }
  if (m.naturalId) {
    const fields = Object.values(aggregate.fields).filter(function (f) { return f.options && f.options.naturalId; });
    if (fields.length === 0) {
      throw new Error(m.name + '(@natural id): ' + aggregate.name + ' has no @naturalId field');
    }
    return fields.map(function (f) { return { name: String(f.name), type: String(f.type), getter: 'get' + _capital(String(f.name)) }; });
  }
  const config = zdl.config || {};
  const idType = config.idJavaType ? String(config.idJavaType) : (String(config.persistence) === 'mongodb' ? 'String' : 'Long');
  return [{ name: 'id', type: idType, getter: 'getId' }];
}

// the key of the pages (the get method's, else the first method with id) and its Java and URL forms
function _pageKey(plan, methods, aggregate, zdl) {
  const keyed = methods.filter(function (m) { return !!m.paramId; });
  const first = keyed.filter(function (m) { return m.returnType === aggregate.name && !m.parameter; })[0] || keyed[0];
  const key = first ? _key(first, aggregate, zdl) : _key({ paramId: 'id' }, aggregate, zdl);
  const names = key.map(function (k) { return k.name; }).join(', ');
  keyed.forEach(function (m) {
    const other = _key(m, aggregate, zdl).map(function (k) { return k.name; }).join(', ');
    if (other !== names) {
      throw new Error('@ui ' + plan.ui + ': ' + m.name + ' takes (' + other + '), the pages of ' + aggregate.name
          + ' take (' + names + ' from ' + first.name + '); a service mixing id and @natural id is not supported yet');
    }
  });
  const natural = !!(first && first.naturalId);
  const path = function (vars) {
    return key.length === 1 && key[0].type !== 'String' && natural ? 'String.valueOf(' + vars[0] + ')' : vars.join(' + "/" + ');
  };
  const instance = plan.instance;
  plan.key = key;
  plan.natural = natural;
  plan.route = '/' + key.map(function (k) { return '{' + k.name + '}'; }).join('/');
  plan.keyParams = key.map(function (k) { return k.type + ' ' + k.name; }).join(', ');
  plan.pathParams = key.map(function (k) { return '@PathVariable ' + k.type + ' ' + k.name; }).join(', ');
  plan.keyArgs = key.map(function (k) { return k.name; }).join(', ');
  // the key as one value: the id, or the URL path of the natural id (`sku`, `year + "/" + code`)
  plan.viewIdType = natural ? 'String' : key[0].type;
  plan.keyPath = natural ? path(key.map(function (k) { return k.name; })) : 'id';
  plan.entityKeyArgs = key.map(function (k) { return instance + '.' + k.getter + '()'; }).join(', ');
  plan.entityKeyPath = natural ? path(key.map(function (k) { return instance + '.' + k.getter + '()'; })) : instance + '.getId()';
}

// route of a method with id: the page key, then the REST path after its last variable (`/{paymentId}/void` -> `/{id}/void`)
function _keyRoute(plan, http, fallback) {
  if (!http || !http.path) {
    return plan.route + (fallback ? '/' + fallback : '');
  }
  const segments = http.path.split('/').filter(function (s) { return s; });
  let last = -1;
  segments.forEach(function (s, i) { if (/^\{.*\}$/.test(s)) { last = i; } });
  const suffix = segments.slice(last + 1).join('/');
  return plan.route + (suffix ? '/' + suffix : '');
}

// Java expression of a URL of the pages, for jte: `"/customers/" + view.id()`, `base + "/new"`
function _jteUrl(plan, rest) {
  const url = (plan.pathVars.length ? 'base + "' : '"' + plan.ui) + rest + '"';
  return url.endsWith(' + ""') ? url.slice(0, -5) : url;
}

// the table of the list page: a row is what the query returns, the aggregate or an output of its own
function _rows(plan, aggregate, zdl) {
  const list = plan.list;
  const type = list.rowIsAggregate ? aggregate : (zdl.outputs || {})[list.rowType] || zdl.entities[list.rowType] || zdl.inputs[list.rowType];
  if (!type) {
    throw new Error('@ui ' + plan.ui + ': ' + list.name + ' returns ' + list.rowType + '[], its rows must be an entity or an output');
  }
  const isEntity = !!zdl.entities[list.rowType];
  const fields = Object.values(type.fields);
  const has = function (name) { return fields.some(function (f) { return String(f.name) === name; }); };
  // the aggregate shows its texts (the rest is on the form page); an output, made for this list, all its simple fields,
  // and so does an aggregate without texts
  const simple = fields.filter(function (f) { return !f.isArray && !_nested(f, zdl) && String(f.name) !== plan.statusField; });
  const texts = simple.filter(function (f) { return f.type === 'String'; });
  const columns = !list.rowIsAggregate ? fields.filter(function (f) { return !f.isArray && !_nested(f, zdl); }) : texts.length ? texts : simple;
  list.rowPackage = isEntity ? 'entities' : 'dtos';
  list.row = list.rowIsAggregate ? plan.instance : _uncap(list.rowType);
  list.rowsLabel = list.rowIsAggregate ? _words(aggregate.classNamePlural) : 'results';
  list.statusField = list.rowIsAggregate ? plan.statusField : null;
  // key of a row, for the link to the detail page: `id`, or `clubId` in an output
  let key = plan.key.map(function (k) { return k.name; });
  if (!isEntity) {
    key = key.map(function (name) { return has(name) || name !== 'id' ? name : plan.idVar; });
  }
  const linked = !!plan.get && (list.rowIsAggregate || (!isEntity && key.every(has)));
  list.rowKey = key.map(function (name) { return { name: name, getter: 'get' + _capital(name) }; });
  list.columns = columns.map(function (f, i) {
    return { name: String(f.name), getter: 'get' + _capital(String(f.name)), text: f.type === 'String', link: linked && i === 0 };
  });
}

function _plan(service, zdl) {
  const aggregateName = service.aggregates[0];
  const aggregate = zdl.entities[aggregateName];
  const ui = String(service.options.ui);
  const instance = String(aggregate.instanceName);
  const idVar = instance + 'Id';
  const entityLabel = _words(aggregate.className);
  const name = _uiName(service);
  const named = name === String(aggregate.className);
  const pathVars = _pathVars(ui);
  _checkFolder(service, zdl);
  const lifecycle = aggregate.options ? aggregate.options.lifecycle : null;
  const statusField = lifecycle && lifecycle.field ? String(lifecycle.field) : null;
  const plan = {
    ui: ui, aggregate: aggregateName, instance: instance, idVar: idVar, entityLabel: entityLabel,
    // `views` names the pages of @ui(onSuccess), `folder` is where the views are
    name: name, folder: _folder(service, zdl), title: named ? String(aggregate.classNamePlural) : name,
    views: String(aggregate.instanceNamePlural), form: instance + 'Form',
    // jte: `base` is a variable of the page when the @ui path has variables, resolved by LayoutModel.url
    pathVars: pathVars, jteBase: pathVars.length ? 'base' : '"' + ui + '"', jteHref: pathVars.length ? '${base}' : ui,
    statusField: statusField, hasStatus: statusField !== null,
    methods: [], actions: [], inputs: [], updateInputs: [],
    list: null, get: null, create: null, update: null, criteria: null,
  };
  const methods = Object.values(service.methods);
  _pageKey(plan, methods, aggregate, zdl);
  for (let i = 0; i < methods.length; i++) {
    const m = methods[i];
    const http = _http(m);
    const hasId = !!m.paramId;
    const input = m.parameter ? String(m.parameter) : null;
    const returnsAggregate = m.returnType === aggregateName && !m.returnTypeIsArray;
    const hasTransition = !!(m.transition && (m.transition.from || m.transition.to));
    const isInput = input !== null && input !== aggregateName && zdl.inputs[input] !== undefined && zdl.inputs[input] !== null;
    const item = {
      name: String(m.name), kind: 'skip', hasId: hasId, input: input, returnsAggregate: returnsAggregate,
      orElse: !!m.returnTypeIsOptional, from: _states(m), verb: 'POST', path: '', action: '',
      // spec:dsl-kotlin/command-outcomes#co-r12: the method errors show as an error flash, as a rejected transition
      catches: ['IllegalStateException'].concat(Array.from(helpers.zdl.methodErrors(m)).map(function (e) { return String(e.exceptionName); })).join(' | '),
    };
    const paginated = !!(m.options && m.options.paginated);
    if (paginated || m.returnTypeIsArray) {
      item.kind = 'list';
      item.paginated = paginated;
      item.rowType = String(m.returnType);
      item.rowIsAggregate = item.rowType === String(aggregateName);
      item.path = '';
      item.verb = 'GET';
    } else if (!hasId && input !== null && returnsAggregate && (input === aggregateName || isInput)) {
      item.kind = 'create';
      item.verb = 'POST';
      item.path = '';
    } else if (hasId && input !== null && !hasTransition && (input === aggregateName || /^update/.test(item.name)) && (input === aggregateName || isInput)) {
      item.kind = 'update';
      item.verb = http && http.verb !== 'GET' && http.verb !== 'DELETE' ? http.verb : 'POST';
      item.path = _keyRoute(plan, http, null);
    } else if (hasId && input === null && !hasTransition && (!http || http.verb === 'GET') && (!plan.get)
        && (m.returnTypeIsOptional || (http && http.verb === 'GET') || /^(get|find|read|load|show)/.test(item.name))
        && m.returnType === aggregateName) {
      item.kind = 'get';
      item.verb = 'GET';
      item.path = plan.route;
    } else if (hasId && (input === null || isInput || input === aggregateName) && !(http && http.verb === 'GET')) {
      // a @get query other than the detail page (e.g. a Blob download) is not a UI action
      item.kind = 'action';
      item.verb = http && http.verb !== 'GET' ? http.verb : 'POST';
      item.action = _actionName(m, aggregateName, http);
      item.path = _keyRoute(plan, http, item.action);
      if (input !== null && item.path === plan.route) {
        // @put("/{id}"): its page needs a route of its own, GET /{id} is the detail page
        item.path += '/' + item.action;
      }
    }
    if (item.kind === 'skip') {
      plan.methods.push(item);
      continue;
    }
    const stripped = String(m.name).replace(aggregateName, '');
    const word = _words(stripped || m.name);
    item.label = _capital(word);
    item.mapping = _capital(item.verb.toLowerCase()) + 'Mapping';
    item.hxMethod = item.verb.toLowerCase();
    item.mapper = 'toInput';
    item.formClass = '';
    item.formAttr = '';
    item.formView = '';
    if (input !== null && (item.kind === 'create' || item.kind === 'update' || item.kind === 'action')) {
      if (input === aggregateName) {
        item.formClass = plan.name + 'Form';
        item.formAttr = plan.form;
        item.formView = plan.folder + '/' + plan.form;
      } else if (item.kind === 'update') {
        item.formClass = plan.name + 'Form';
        item.formAttr = plan.form;
        item.formView = plan.folder + '/' + plan.form;
        item.mapper = 'to' + input;
        if (plan.updateInputs.indexOf(input) < 0) {
          plan.updateInputs.push(input);
        }
      } else {
        item.formClass = input + 'Form';
        item.formAttr = _uncap(input) + 'Form';
        item.formView = plan.folder + '/' + item.formAttr;
        item.mapper = 'to' + input;
        if (plan.inputs.indexOf(input) < 0) {
          plan.inputs.push(input);
        }
      }
    }
    // redirect after success: the form page when the command returns the aggregate, else the list
    item.redirectsToForm = item.returnsAggregate;
    // flash message
    if (item.kind === 'create') {
      item.flash = /^create/.test(item.name) ? _capital(entityLabel) + ' created' : _capital(_words(m.name)) + ': done';
      item.createLabel = /^create/.test(item.name) ? 'New ' + entityLabel : item.label;
    } else if (item.kind === 'update') {
      item.flash = _capital(entityLabel) + ' saved';
    } else if (item.verb === 'DELETE' || /^delete/.test(item.name)) {
      item.flash = _capital(entityLabel) + ' deleted';
    } else {
      item.flash = _capital(_words(m.name)) + ': done';
    }
    item.confirm = item.label + ' this ' + entityLabel + '?';
    item.danger = item.verb === 'DELETE' || /^(delete|remove|cancel)/.test(item.name);
    // Thymeleaf / jte conditions: the action shows only in the `from` states of its @transition
    const states = item.from;
    item.thIf = '';
    item.jteIf = '';
    if (item.kind === 'action' && states.length > 0 && statusField) {
      item.thIf = '${status != null and (' + states.map(function (s) { return "status == '" + s + "'"; }).join(' or ') + ')}';
      item.jteIf = 'view.status() != null && (' + states.map(function (s) { return 'view.status().equals("' + s + '")'; }).join(' || ') + ')';
    }
    // URL of the target with the id of the form page
    const suffix = hasId ? item.path.slice(plan.route.length) : item.path;
    item.thUrl = !hasId ? '@{' + ui + item.path + '}'
        : plan.natural ? '@{|' + ui + '/${' + idVar + '}' + suffix + '|}' : '@{' + ui + item.path + '(id=${' + idVar + '})}';
    item.jteUrl = _jteUrl(plan, hasId ? '/" + view.id() + "' + suffix : item.path);
    plan.methods.push(item);
    if (item.kind === 'action') {
      plan.actions.push(item);
    } else if (item.kind === 'list') {
      if (!plan.list) {
        plan.list = item;
        plan.criteria = input;
      }
    } else if (!plan[item.kind]) {
      plan[item.kind] = item;
    }
  }
  methods.forEach(function (m) {
    const item = plan.methods.filter(function (i) { return i.name === String(m.name); })[0];
    if (item && item.kind !== 'skip' && item.kind !== 'list' && item.kind !== 'get') {
      _navigation(item, m, plan, aggregate);
    }
  });
  plan.methods.forEach(function (m) {
    if (m.kind !== 'skip') {
      // where Cancel of its page goes: the form page when there is one for this id
      const back = !!plan.get && m.hasId;
      m.thBack = !back ? '@{' + ui + '}' : plan.natural ? '@{|' + ui + '/${' + idVar + '}|}' : '@{' + ui + '/{id}(id=${' + idVar + '})}';
      m.jteBack = _jteUrl(plan, back ? '/" + view.id() + "' : '');
    }
  });
  // without a detail page every command goes back to the list
  plan.methods.forEach(function (m) { m.redirectsToForm = !!m.redirectsToForm && !!plan.get; });
  if (plan.list) {
    _rows(plan, aggregate, zdl);
  }
  const all = plan.methods.filter(function (m) { return m.kind !== 'skip'; });
  const hasFormMethod = all.some(function (m) { return m.kind === 'create' || m.kind === 'update' || (m.kind === 'action' && m.input); });
  const verbs = {};
  all.forEach(function (m) { if (m.kind !== 'list') { verbs[m.verb] = true; } });
  _rules(plan, service, aggregate, zdl);
  plan.uses = {
    valid: hasFormMethod,
    pathVariable: all.some(function (m) { return m.hasId; }),
    post: !!verbs.POST || all.some(function (m) { return m.kind === 'action' && m.input; }) ,
    put: !!verbs.PUT, patch: !!verbs.PATCH, delete: !!verbs.DELETE,
    redirect: all.some(function (m) { return m.kind !== 'list' && m.kind !== 'get'; }),
    notFound: all.some(function (m) { return m.orElse || m.kind === 'get'; }),
    binding: hasFormMethod,
    forward: all.some(function (m) { return m.forwards; }),
    segment: !!plan.usesSegment,
  };
  // the entity form is editable when it creates (aggregate input) or updates
  plan.createsWithForm = !!(plan.create && plan.create.input === aggregateName);
  plan.editableForm = plan.createsWithForm || !!plan.update;
  plan.hasCommands = all.some(function (m) { return m.kind === 'create' || m.kind === 'update' || m.kind === 'action'; });
  return plan;
}

// --- Rules of the model that the generated code does not enforce (option showRules)

// names in @rules(a, b) and in its deprecated alias @policy, of a method, a type or a field
function _ruleNames(element) {
  const names = [];
  function collect(value) {
    if (typeof value === 'string') {
      if (value.trim() && names.indexOf(value) < 0) names.push(value);
    } else if (value !== null && value !== undefined && typeof value === 'object') {
      Object.values(value).forEach(collect);
    }
  }
  const options = element ? element.options : null;
  if (options) {
    collect(options.rules);
    collect(options.policy);
  }
  return names;
}

// the rules of that name: its key (`Booking.oneSlot`, `oneSlot`), else every rule named so, as the backend generator does
function _namedRules(name, zdl) {
  const rules = zdl.rules || {};
  return rules[name] ? [rules[name]] : Object.values(rules).filter(function (r) { return String(r.name) === name; });
}

function _ruleKey(rule) {
  return (rule.aggregate ? rule.aggregate + '.' : '') + rule.name;
}

function _allMethods(zdl) {
  const methods = [];
  Object.values(zdl.services || {}).forEach(function (s) { Object.values(s.methods || {}).forEach(function (m) { methods.push(m); }); });
  return methods;
}

// `rules (Type) {...}`, plus those that the type or its fields name. Of an entity, without those that a command names:
// they are on the page of that command
function _typeRules(type, zdl) {
  if (!type) {
    return [];
  }
  let rules = Object.values(zdl.rules || {}).filter(function (r) { return String(r.aggregate) === String(type); });
  const entity = (zdl.entities || {})[type];
  if (entity) {
    const named = {};
    _allMethods(zdl).forEach(function (m) {
      _ruleNames(m).forEach(function (n) { _namedRules(n, zdl).forEach(function (r) { named[_ruleKey(r)] = true; }); });
    });
    rules = rules.filter(function (r) { return !named[_ruleKey(r)]; });
  }
  const model = entity || (zdl.inputs || {})[type] || (zdl.outputs || {})[type];
  if (model) {
    [model].concat(Object.values(model.fields || {})).forEach(function (element) {
      _ruleNames(element).forEach(function (n) { rules = rules.concat(_namedRules(n, zdl)); });
    });
  }
  return rules;
}

function _javaString(text) {
  return '"' + String(text).replace(/\s+/g, ' ').trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

// plan.rules: each rule once, with the methods whose pages show it. m.hasRules, plan.formRules: which pages have any
function _rules(plan, service, aggregate, zdl) {
  const byKey = {};
  plan.rules = [];
  plan.methods.forEach(function (item) {
    item.hasRules = false;
    item.rulesClass = plan.name + 'Rules';
    if (item.kind === 'skip') {
      return;
    }
    const method = service.methods[item.name];
    let rules = [];
    _ruleNames(method).forEach(function (n) { rules = rules.concat(_namedRules(n, zdl)); });
    rules = rules.concat(_typeRules(item.input, zdl));
    // the rows of a list of aggregates have the rules of the detail page: they are only there
    const returned = method.returnType ? String(method.returnType) : null;
    if (item.kind === 'get' || (item.kind === 'list' && (zdl.outputs || {})[returned])) {
      rules = rules.concat(_typeRules(returned, zdl));
    }
    rules.forEach(function (rule) {
      const key = _ruleKey(rule);
      if (!byKey[key]) {
        byKey[key] = { name: String(rule.name), methods: [] };
        byKey[key].text = _javaString(rule.value ? rule.value : _capital(_words(rule.name)));
        plan.rules.push(byKey[key]);
      }
      if (byKey[key].methods.indexOf(item.name) < 0) {
        byKey[key].methods.push(item.name);
      }
      item.hasRules = true;
    });
  });
  plan.rules.forEach(function (r) { r.args = r.methods.map(_javaString).join(', '); });
  // the page of the aggregate: its form (create, update), what it shows and the buttons without a form of their own
  function rulesOf(items) {
    const names = items.filter(function (m) { return m && m.hasRules; }).map(function (m) { return _javaString(m.name); });
    return names.length ? plan.name + 'Rules.of(' + names.join(', ') + ')' : null;
  }
  const onNew = rulesOf([plan.createsWithForm ? plan.create : null]);
  const onDetail = rulesOf([plan.get, plan.update].concat(plan.actions.filter(function (m) { return !m.input; })));
  const none = 'java.util.List.of()';
  plan.formRules = onNew || onDetail ? 'view.isNew() ? ' + (onNew || none) + ' : ' + (onDetail || none) : null;
}

// true when the project shows its pending rules (option showRules) and a @ui service has any
function uiShowsRules(showRules, zdl) {
  return showRules === true && _uiServices(zdl).some(function (s) { return _plan(s, zdl).rules.length > 0; });
}

// Java expression of the message after a command: its text, plus the rules that were not checked
function uiFlash(m, showRules) {
  const text = _javaString(m.flash);
  return showRules === true && m.hasRules ? m.rulesClass + '.notChecked(' + text + ', ' + _javaString(m.name) + ')' : text;
}

function uiPlan(service, zdl) {
  return _plan(service, zdl);
}

// --- Form model: what the form objects hold and the pages show. Kinds of item (`itemKind`):
//   scalar  one control
//   ref     a to-one relationship to another aggregate: a control with its id (`citizenId`)
//   values  an array of simple values (`String[]`): one control, comma separated
//   object  a nested type: a group of controls, held in a nested form class
//   rows    an array of a nested type or an owned to-many relationship: rows to add and remove

// the nested type of a field, or null when it is a simple value or an enum
function _nested(field, zdl) {
  return field.isEnum ? null : zdl.entities[field.type] || zdl.inputs[field.type] || (zdl.outputs || {})[field.type] || null;
}

function _has(field, validation) {
  return !!(field.validations && field.validations[validation]);
}

function _without(field, validation) {
  const validations = {};
  Object.keys(field.validations || {}).forEach(function (k) { if (k !== validation) validations[k] = field.validations[k]; });
  return { name: field.name, type: field.type, isEnum: field.isEnum, isArray: field.isArray, options: field.options, validations: validations };
}

function _idType(zdl) {
  return _key({ paramId: 'id' }, {}, zdl)[0].type;
}

// the nested form class of a type; an optional group is validated only when something is filled in
function _group(type, nested, optional, model, zdl, path) {
  if (path.indexOf(type) >= 0) {
    throw new Error('@ui form: ' + path.concat(type).join(' -> ') + ' is recursive, not supported');
  }
  let group = model.groups.filter(function (g) { return g.type === type; })[0];
  if (group && (group.optional === optional || !group.optional)) {
    return group;
  }
  if (!group) {
    group = { type: type, formClass: type + 'Form', label: type.replace(/Input$/, ''), isObject: false };
    model.groups.push(group);
  }
  group.optional = optional;
  const fields = Object.values(nested.fields);
  group.required = fields.filter(function (f) { return _has(f, 'required') && f.type !== 'Boolean' && !f.isArray && !_nested(f, zdl); })
      .map(function (f) { return String(f.name); });
  group.items = fields.map(function (f) { return _item(optional ? _without(f, 'required') : f, model, zdl, path.concat(type)); });
  const simple = group.items.filter(function (i) { return i.itemKind !== 'object'; });
  group.simpleNames = simple.map(function (i) { return i.name; }).join(', ');
  group.hasValues = simple.some(function (i) { return i.itemKind === 'values'; });
  group.objects = group.items.filter(function (i) { return i.itemKind === 'object'; });
  group.checksComplete = optional && group.required.length > 0;
  group.requiredNames = group.required.join(', ');
  return group;
}

function _item(field, model, zdl, path) {
  const name = String(field.name);
  const nested = _nested(field, zdl);
  if (!nested) {
    return { itemKind: field.isArray ? 'values' : 'scalar', name: name, field: field };
  }
  if (field.isArray && path.length > 0) {
    throw new Error('@ui form: ' + path.join('.') + '.' + name + ' is a collection inside another nested type, not supported');
  }
  return _nestedItem(name, String(field.type), nested, !!field.isArray, field.validations || {}, model, zdl, path);
}

function _nestedItem(name, type, nested, isCollection, validations, model, zdl, path) {
  const optional = !isCollection && !validations.required;
  const group = _group(type, nested, optional, model, zdl, path);
  group.isObject = group.isObject || !isCollection;
  return { itemKind: isCollection ? 'rows' : 'object', name: name, type: type, group: group, optional: optional, validations: validations };
}

function _formModel(type, zdl) {
  const model = { items: [], groups: [], refs: [] };
  const lifecycle = type.options ? type.options.lifecycle : null;
  const skip = lifecycle && lifecycle.field ? String(lifecycle.field) : null; // a badge, changed by transitions
  Object.values(type.fields).forEach(function (f) {
    if (String(f.name) !== skip) {
      model.items.push(_item(f, model, zdl, []));
    }
  });
  Array.from(type.relationships || []).forEach(function (r) {
    if (!r.ownerSide || !r.fieldName) {
      return;
    }
    const other = zdl.entities[r.otherEntityName];
    const name = String(r.fieldName);
    if (!r.isCollection && other.options && other.options.aggregate) {
      const field = { name: name + 'Id', type: _idType(zdl), isEnum: false, isArray: false, options: {}, validations: r.validations || {} };
      model.items.push({ itemKind: 'ref', name: field.name, field: field });
      model.refs.push({ name: name, idName: field.name, idType: field.type, type: String(r.otherEntityName) });
      return;
    }
    const item = _nestedItem(name, String(r.otherEntityName), other, !!r.isCollection, r.validations || {}, model, zdl, []);
    item.relationship = true;
    model.items.push(item);
  });
  model.rows = model.items.filter(function (i) { return i.itemKind === 'rows'; });
  model.refTypes = model.refs.filter(function (r, i) { return model.refs.findIndex(function (o) { return o.type === r.type; }) === i; });
  model.hasObjects = _allItems(model).some(function (i) { return i.itemKind === 'object'; });
  return model;
}

function _allItems(model) {
  return model.groups.reduce(function (all, g) { return all.concat(g.items); }, model.items);
}

function _enums(model, kinds) {
  const found = [];
  _allItems(model).forEach(function (i) {
    if (kinds.indexOf(i.itemKind) >= 0 && i.field.isEnum && found.indexOf(String(i.field.type)) < 0) {
      found.push(String(i.field.type));
    }
  });
  return found;
}

// the form object of an aggregate or of a command input
function uiForm(type, zdl) {
  return _formModel(type, zdl);
}

// add/remove handlers of the rows of a service: its aggregate form (when it can be edited) and the forms of its commands
function uiRowHandlers(service, zdl) {
  const plan = _plan(service, zdl);
  const handlers = !plan.editableForm ? [] : _formModel(zdl.entities[plan.aggregate], zdl).rows.map(function (r) {
    return { row: r, path: '/form/' + r.name, method: r.name, formAttr: plan.form, formClass: plan.name + 'Form', view: null };
  });
  plan.inputs.forEach(function (input) {
    _formModel(zdl.inputs[input], zdl).rows.forEach(function (r) {
      handlers.push({ row: r, path: '/form/' + _uncap(input) + '/' + r.name, method: _uncap(input) + _capital(r.name),
        formAttr: _uncap(input) + 'Form', formClass: input + 'Form', view: _uncap(input) });
    });
  });
  return handlers;
}

// controls of a list of items, with the groups flattened: { open } and { close } mark the fieldset of an object;
// `prefix` is the binding path of the control (`guestContact.`), `getter` the Java path to its object
function uiControls(items) {
  const controls = [];
  function add(list, prefix, getter, indent) {
    list.forEach(function (i) {
      if (i.itemKind === 'object') {
        controls.push({ open: true, indent: indent, name: i.name, path: prefix + i.name, checksComplete: i.group.checksComplete });
        add(i.group.items, prefix + i.name + '.', getter + '.get' + _capital(i.name) + '()', indent + '  ');
        controls.push({ close: true, indent: indent });
      } else if (i.itemKind === 'values') {
        const field = { name: i.name, type: 'String', isEnum: false, isArray: false, options: {}, validations: {} };
        controls.push({ field: field, prefix: prefix, getter: getter, indent: indent, hint: ' (comma separated)' });
      } else if (i.itemKind !== 'rows') {
        controls.push({ field: i.field, prefix: prefix, getter: getter, indent: indent, hint: '' });
      }
    });
  }
  add(Array.from(items), '', '', '');
  return controls;
}

const _JAVA_TYPES = {
  BigDecimal: 'java.math.BigDecimal', LocalDate: 'java.time.LocalDate', LocalDateTime: 'java.time.LocalDateTime',
  Instant: 'java.time.LocalDateTime', ZonedDateTime: 'java.time.ZonedDateTime', OffsetDateTime: 'java.time.OffsetDateTime',
  LocalTime: 'java.time.LocalTime', Duration: 'java.time.Duration', UUID: 'java.util.UUID',
};

// imports of a form class, sorted
function uiFormImports(type, zdl, entitiesPackage) {
  const model = _formModel(type, zdl);
  const imports = {};
  const add = function (name) { imports[name] = true; };
  const constraint = function (name) { add('jakarta.validation.constraints.' + name); };
  _enums(model, ['scalar', 'values']).forEach(function (e) { add(entitiesPackage + '.' + e); });
  _allItems(model).forEach(function (i) {
    if (i.itemKind === 'rows' || i.itemKind === 'object') {
      add('jakarta.validation.Valid');
    }
    if (i.itemKind === 'rows' || i.itemKind === 'values') {
      add('java.util.ArrayList');
      add('java.util.List');
    }
    const field = i.field || i;
    if (i.itemKind !== 'object' && (_has(field, 'minlength') || _has(field, 'maxlength'))) {
      constraint('Size');
    }
    if (!i.field) {
      return;
    }
    const type = String(field.type);
    if (_JAVA_TYPES[type]) {
      add(_JAVA_TYPES[type]);
    }
    if (type === 'LocalDate' || type === 'LocalDateTime' || type === 'Instant') {
      add('org.springframework.format.annotation.DateTimeFormat');
    }
    if (i.itemKind === 'values') {
      return;
    }
    if (_has(field, 'required')) constraint(type === 'String' ? 'NotBlank' : 'NotNull');
    if (_has(field, 'pattern')) constraint('Pattern');
    if (_has(field, 'min')) constraint(type === 'BigDecimal' ? 'DecimalMin' : 'Min');
    if (_has(field, 'max')) constraint(type === 'BigDecimal' ? 'DecimalMax' : 'Max');
  });
  if (model.groups.some(function (g) { return g.isObject; })) add('java.util.stream.Stream');
  if (model.groups.some(function (g) { return g.isObject && g.checksComplete; })) constraint('AssertTrue');
  return Object.keys(imports).sort();
}

// the form mapper converts Instant fields when a form of the service has one
function uiUsesInstant(service, zdl) {
  const types = [zdl.entities[service.aggregates[0]]].concat(_plan(service, zdl).inputs.map(function (name) { return zdl.inputs[name]; }));
  return types.some(function (type) {
    return _allItems(_formModel(type, zdl)).some(function (i) { return i.field && String(i.field.type) === 'Instant'; });
  });
}

// enums with a select in the pages of a service: aggregate form, rows and the inputs of its commands
function uiEnumNames(service, zdl) {
  const found = _enums(_formModel(zdl.entities[service.aggregates[0]], zdl), ['scalar']);
  _plan(service, zdl).inputs.forEach(function (name) {
    uiInputEnums(zdl.inputs[name], zdl).forEach(function (e) { if (found.indexOf(e) < 0) found.push(e); });
  });
  return found;
}

// --- Several modules (a ZDL with moduleBasePackage each) in one application

// package of what all the pages share (FormErrors, LayoutModel...): one for the application, whatever the module and its layout
function uiSharedPackage(layout, zdl) {
  const module = zdl.config ? zdl.config.moduleBasePackage : null;
  if (!module) {
    return String(layout.adaptersPackage) + '.ui';
  }
  const common = String(layout.commonPackage || '');
  // without basePackage in the ZDL or the command line it stays as "{{basePackage}}": the parent of the module
  const base = !common || common.indexOf('{') >= 0 ? String(module).replace(/\.[^.]+$/, '') : common;
  return base + '.ui';
}

function uiIsModule(zdl) {
  return !!(zdl.config && zdl.config.moduleBasePackage);
}

// class with the menu links of this ZDL: BookingsNav in a module, else UiNav
function uiNavClass(zdl) {
  return uiIsModule(zdl) ? _capital(String(zdl.config.moduleBasePackage).split('.').pop()) + 'Nav' : 'UiNav';
}

// one link per @ui service with a page to open without an id: its list, else its create form
function uiNavLinks(zdl) {
  return _uiServices(zdl).map(function (service) {
    const plan = _plan(service, zdl);
    return { title: plan.title, path: plan.list ? plan.ui : plan.create ? plan.ui + '/new' : null };
  }).filter(function (link) { return link.path; });
}

function _uiServices(zdl) {
  return Object.values(zdl.services).filter(function (s) { return s.options && s.options.ui; });
}

// { plan, method } of the @ui service whose create/action method takes the input, or null
function _owner(inputName, zdl) {
  const plans = _uiServices(zdl).map(function (s) { return _plan(s, zdl); })
      .filter(function (p) { return p.inputs.indexOf(String(inputName)) >= 0; });
  if (plans.length > 1) {
    throw new Error('@ui: the commands of ' + plans.map(function (p) { return p.name + 'Service'; }).join(' and ') + ' share the input '
        + inputName + '; its page belongs to one service, give each its own input');
  }
  if (plans.length === 0) {
    return null;
  }
  const method = plans[0].methods.filter(function (m) { return m.input === String(inputName) && (m.kind === 'create' || m.kind === 'action'); })[0];
  return { plan: plans[0], method: method };
}

// true when a @ui command takes the input: it gets a form object and a page
function uiIsCommandInput(inputName, zdl) {
  return _owner(inputName, zdl) !== null;
}

// views folder + page name of the input form: customers/pauseInputForm
function uiInputView(inputName, zdl) {
  const owner = _owner(inputName, zdl);
  return owner ? owner.method.formView : '';
}

// what the page of an input form needs: the plan of its service and the command method
function uiOwner(inputName, zdl) {
  const owner = _owner(inputName, zdl);
  return owner ? { plan: owner.plan, m: owner.method } : null;
}

// enums with a select in the page of an input
function uiInputEnums(input, zdl) {
  return _enums(_formModel(input, zdl), ['scalar']);
}
