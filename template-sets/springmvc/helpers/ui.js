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

function _plan(service, zdl) {
  const aggregateName = service.aggregates[0];
  const aggregate = zdl.entities[aggregateName];
  const ui = String(service.options.ui);
  const instance = String(aggregate.instanceName);
  const idVar = instance + 'Id';
  const entityLabel = _words(aggregate.className);
  const lifecycle = aggregate.options ? aggregate.options.lifecycle : null;
  const statusField = lifecycle && lifecycle.field ? String(lifecycle.field) : null;
  const plan = {
    ui: ui, aggregate: aggregateName, instance: instance, idVar: idVar, entityLabel: entityLabel,
    views: String(aggregate.instanceNamePlural), form: instance + 'Form',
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
        item.formClass = aggregateName + 'Form';
        item.formAttr = plan.form;
        item.formView = plan.views + '/' + plan.form;
      } else if (item.kind === 'update') {
        item.formClass = aggregateName + 'Form';
        item.formAttr = plan.form;
        item.formView = plan.views + '/' + plan.form;
        item.mapper = 'to' + input;
        if (plan.updateInputs.indexOf(input) < 0) {
          plan.updateInputs.push(input);
        }
      } else {
        item.formClass = input + 'Form';
        item.formAttr = _uncap(input) + 'Form';
        item.formView = plan.views + '/' + item.formAttr;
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
    item.jteUrl = '"' + ui + (hasId ? '/" + view.id() + "' + suffix : item.path) + '"';
    item.jteUrl = item.jteUrl.endsWith(' + ""') ? item.jteUrl.slice(0, -5) : item.jteUrl;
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
      m.jteBack = back ? '"' + ui + '/" + view.id()' : '"' + ui + '"';
    }
  });
  const all = plan.methods.filter(function (m) { return m.kind !== 'skip'; });
  const hasFormMethod = all.some(function (m) { return m.kind === 'create' || m.kind === 'update' || (m.kind === 'action' && m.input); });
  const verbs = {};
  all.forEach(function (m) { if (m.kind !== 'list') { verbs[m.verb] = true; } });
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

function uiPlan(service, zdl) {
  return _plan(service, zdl);
}

// fields of the aggregate form: everything but the @lifecycle field (shown as a badge, changed by transitions)
function uiFields(aggregate) {
  const lifecycle = aggregate.options ? aggregate.options.lifecycle : null;
  const skip = lifecycle && lifecycle.field ? String(lifecycle.field) : null;
  return Object.values(aggregate.fields).filter(function (f) { return f.name !== skip; });
}

// enums used by the controls of a service: aggregate form, rows and the inputs of its commands
function uiEnumNames(service, zdl) {
  const aggregate = zdl.entities[service.aggregates[0]];
  const found = [];
  function scan(fields) {
    Object.values(fields).forEach(function (f) {
      if (f.isEnum && found.indexOf(String(f.type)) < 0) {
        found.push(String(f.type));
      }
    });
  }
  uiFields(aggregate).forEach(function (f) {
    if (f.options && f.options.json) {
      scan(zdl.entities[f.type].fields);
    } else if (f.isEnum && found.indexOf(String(f.type)) < 0) {
      found.push(String(f.type));
    }
  });
  Array.from(aggregate.relationships || []).forEach(function (r) {
    if (r.ownerSide) {
      scan(zdl.entities[r.otherEntityName].fields);
    }
  });
  _plan(service, zdl).inputs.forEach(function (name) { scan(zdl.inputs[name].fields); });
  return found;
}

function _uiServices(zdl) {
  return Object.values(zdl.services).filter(function (s) { return s.options && s.options.ui; });
}

// { plan, method } of the @ui service whose create/action method takes the input, or null
function _owner(inputName, zdl) {
  const services = _uiServices(zdl);
  for (let i = 0; i < services.length; i++) {
    const plan = _plan(services[i], zdl);
    if (plan.inputs.indexOf(String(inputName)) >= 0) {
      const method = plan.methods.filter(function (m) { return m.input === String(inputName) && (m.kind === 'create' || m.kind === 'action'); })[0];
      return { plan: plan, method: method };
    }
  }
  return null;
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

// enums of the fields of an input (no duplicates)
function uiInputEnums(entity) {
  const found = [];
  Object.values(entity.fields).forEach(function (f) {
    if (f.isEnum && found.indexOf(String(f.type)) < 0) {
      found.push(String(f.type));
    }
  });
  return found;
}
