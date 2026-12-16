// What the UI generates for a @ui service: routes, forms and actions, derived from the shape of its
// methods (methodRole, transitionFrom: helpers/model.js of nodejs-rest-api).
//
// Each method is a query or a command. A query has no input, returns something and is not a
// @transition; it answers GET. Every other method is a command and answers POST. @get, @post, @put
// and @delete override the verb and the path suffix of a command.

function _kebab(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

function _humanize(name) {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function _http(method) {
  const http = helpers.zdl.httpOption(method);
  return http ? { verb: http.httpMethod, path: http.httpOptions && http.httpOptions.path ? String(http.httpOptions.path) : '' } : null;
}

/** `pauseSubscription` -> `pause`; the REST path suffix (`/{id}/pause` -> `pause`) wins when there is one. */
function _actionName(method, aggregate, http) {
  if (http && http.path) {
    const suffix = http.path.replace(/^\/\{[^}]+\}/, '').replace(/^\/+/, '');
    if (suffix) return suffix;
  }
  const bare = method.name.replace(aggregate, '').replace(aggregate.charAt(0).toLowerCase() + aggregate.slice(1), '');
  return _kebab(bare || method.name);
}

function _capitalize(name) {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function _isQuery(method, http) {
  if (http) return http.verb === 'get';
  return !method.parameter && !!method.returnType && !method.transition;
}

/**
 * The page of a `@ui` navigation value: 'list' (`<instancePlural>List`, needs a list method) or 'details'
 * (`<instance>Details`, the form page of an id, needs the get method). This set always navigates with
 * Post/Redirect/Get, so a bare page and "redirect:<page>" both redirect.
 */
function _page(value, entity, m, method, where) {
  const text = String(value).trim();
  const page = text.replace(/^redirect:/, '').trim();
  if (page.charAt(0) === '/') {
    if (text.indexOf('redirect:') !== 0) {
      throw new Error('@ui ' + where + ' of ' + method + ': "' + page + '" is a path, valid only with redirect:');
    }
    return { path: page };
  }
  const list = String(entity.instanceNamePlural) + 'List';
  const details = String(entity.instanceName) + 'Details';
  if (page === list && m.list) return 'list';
  if (page === details && m.get) return 'details';
  throw new Error('@ui ' + where + ' of ' + method + ': unknown page "' + page + '", expected ' + [m.list ? list : '', m.get ? details : ''].filter(Boolean).join(' or '));
}

/** URL a command redirects to: the list, or the form page of `idExpr`. */
function _successUrl(where, ui, idExpr) {
  return where === 'list' ? "'" + ui + "'" : '`' + ui + '/${' + idExpr + '}`';
}

/**
 * spec:roadmap/ui-navigation#un-r6: URL of a redirect path, each `{param}` from the key of the method (`{id}`), then,
 * when `entityVar` is set (onSuccess of a method that returns the aggregate), a field of the returned aggregate;
 * values URL-encoded as path segments.
 */
function _pathUrl(path, method, entity, entityVar, where) {
  return '`' + path.replace(/\{([^}]+)\}/g, function (whole, name) {
    let expr;
    if (name === 'id' && method.paramId) expr = 'id';
    else if (entityVar && (name === 'id' || entity.fields[name])) expr = entityVar + '.' + name;
    else {
      throw new Error('@ui ' + where + ' of ' + method.name + ': unknown parameter {' + name + '} in "' + path + '", expected '
        + (method.paramId ? 'id' : 'no key (the method has none)') + (entityVar ? ' or a field of ' + entity.name : ''));
    }
    return '${encodeURIComponent(String(' + expr + '))}';
  }) + '`';
}

/**
 * Where a command goes: `item.successUrl` from `@ui(onSuccess)`, else `fallback` ('list' or 'details'), and
 * `item.failures` (`[{className, url}]`) from `@ui(onFailure: { Error: page })`, each key an error of the method's
 * result (spec:roadmap/ui-navigation#un-r4). Errors without a page keep the default: back to the form page with the message.
 */
function _navigation(item, method, entity, m, fallback, idExpr, entityVar) {
  const ui = method.options && typeof method.options.ui === 'object' ? method.options.ui : null;
  const success = ui && ui.onSuccess ? _page(ui.onSuccess, entity, m, method.name, 'onSuccess') : fallback;
  item.successUrl = success.path ? _pathUrl(success.path, method, entity, entityVar, 'onSuccess') : _successUrl(success, m.ui, idExpr);
  const errors = commandErrors(method);
  item.hasErrors = errors.length > 0;
  item.failures = [];
  const failures = ui && ui.onFailure ? ui.onFailure : {};
  Object.keys(failures).forEach(function (name) {
    const error = errors.filter(function (e) { return e.name === name; })[0];
    if (!error) {
      throw new Error('@ui onFailure of ' + method.name + ': ' + name + ' is not an error of the method');
    }
    const page = _page(failures[name], entity, m, method.name, 'onFailure');
    if (page === 'details' && !method.paramId) {
      throw new Error('@ui onFailure of ' + method.name + ': ' + failures[name] + ' needs the id, the method has none');
    }
    const url = page.path ? _pathUrl(page.path, method, entity, '', 'onFailure') : _successUrl(page, m.ui, 'id');
    item.failures.push({ className: error.className, url: url });
    if (m.errorClasses.indexOf(error.className) < 0) m.errorClasses.push(error.className);
  });
  if (item.hasErrors) m.hasErrors = true;
}

function uiModel(service, options) {
  const model = options.data.root.zdl;
  const aggregate = service.aggregates[0];
  const entity = model.entities[aggregate];
  const result = {
    ui: service.options.ui,
    aggregate: aggregate,
    list: null,
    get: null,
    create: null,
    update: null,
    delete: null,
    actions: [],
    forms: [],
    errorClasses: [],
    hasErrors: false,
    inputs: [],
    lifecycle: entity.lifecycle ? { field: entity.lifecycle.field, type: entity.fields[entity.lifecycle.field].type, initial: entity.lifecycle.initial } : null,
  };
  const addInput = function (name) {
    if (name && name !== aggregate && model.inputs[name] && result.inputs.indexOf(name) < 0) result.inputs.push(name);
  };
  Object.values(service.methods).forEach(function (method) {
    if (method.naturalId) {
      throw new Error(method.name + '(@natural id): not supported by node-ssr-htmx (nodejs-rest-api has no natural-id lookups)');
    }
    const role = methodRole(method, service);
    const http = _http(method);
    const name = method.name;
    if (role === 'list') {
      if (!result.list) result.list = { method: name, criteria: method.parameter || '' };
    } else if (role === 'get') {
      if (!result.get) result.get = { method: name };
    } else if (role === 'create') {
      if (!result.create) {
        result.create = { method: name, input: method.parameter, onAggregate: method.parameter === aggregate };
        if (method.parameter !== aggregate) {
          addInput(method.parameter);
          result.forms.push({ method: name, className: _capitalize(name), input: method.parameter, kind: 'create', action: '', label: _humanize(name) });
        }
      }
    } else if (role === 'update') {
      if (!result.update) {
        result.update = { method: name, input: method.parameter, onAggregate: method.parameter === aggregate, verb: http ? http.verb : 'post', fields: [] };
        if (method.parameter !== aggregate) {
          addInput(method.parameter);
          result.update.fields = Object.values(model.inputs[method.parameter].fields).map(function (f) { return f.name; });
        }
      }
    } else if (role === 'delete') {
      if (!result.delete) result.delete = { method: name, verb: http ? http.verb : 'post' };
    } else if (role === 'action' && !_isQuery(method, http)) {
      const action = _actionName(method, aggregate, http);
      const verb = http ? http.verb : 'post';
      result.actions.push({
        method: name,
        className: _capitalize(name),
        action: action,
        label: _humanize(action),
        title: _humanize(name),
        verb: verb,
        extraVerb: verb === 'post' ? '' : verb,
        input: method.parameter || '',
        returnsAggregate: method.returnType === aggregate,
        from: transitionFrom(method),
        to: method.transition && method.transition.to ? method.transition.to : '',
      });
      if (method.parameter) {
        addInput(method.parameter);
        result.forms.push({ method: name, className: _capitalize(name), input: method.parameter, kind: 'action', action: action, label: _humanize(name) });
      }
    }
  });
  const methods = service.methods;
  const url = function (item, fallback, idExpr, entityVar) {
    if (item) _navigation(item, methods[item.method], entity, result, fallback, idExpr, entityVar);
  };
  url(result.create, 'details', 'created.id', 'created');
  if (result.create) result.create.usesCreated = result.create.successUrl.indexOf('created') >= 0;
  url(result.update, 'details', 'id', 'updated');
  url(result.delete, 'list', 'id', '');
  result.actions.forEach(function (action) { url(action, action.returnsAggregate ? 'details' : 'list', 'id', action.returnsAggregate ? 'result' : ''); });
  const createOnAggregate = !!(result.create && result.create.onAggregate);
  const aggSend = createOnAggregate || !!result.update;
  result.flags = {
    readAgg: createOnAggregate || !!(result.update && result.update.onAggregate),
    emptyAgg: createOnAggregate,
    aggSend: aggSend,
    aggPage: !!result.get || aggSend,
    toForm: !!result.get,
    conflict: !!result.update || result.actions.length > 0 || !!(result.delete && result.delete.hasErrors),
    actions: result.actions.length > 0,
    forms: result.forms.length > 0,
    actionGuard: !!result.get && result.actions.some(function (action) { return !!action.input; }),
    validates: !!result.create || !!result.update || result.forms.length > 0,
    noErrors: !!result.get || !!result.create || !!result.update || result.forms.length > 0,
    html: !!result.list || aggSend || result.forms.length > 0,
    commands: !!result.create || !!result.update || !!result.delete || result.actions.length > 0,
  };
  return result;
}

/** True if the aggregate form has controls the user can change (the service has an update method). */
function isEditable(field, ui) {
  if (!ui.update) return false;
  if (ui.update.onAggregate) return true;
  return ui.update.fields.indexOf(field.name) >= 0;
}

/** Enum types of the form fields (aggregate fields, owned entities, inputs of the forms), with what each needs. */
function formEnums(ui, options) {
  const model = options.data.root.zdl;
  const result = [];
  const add = function (field, withName) {
    if (!field.isEnum) return;
    const found = result.filter(function (e) { return e.name === field.type; })[0];
    if (found) {
      found.withName = found.withName || withName;
    } else {
      result.push({ name: field.type, lower: field.type.charAt(0).toLowerCase() + field.type.slice(1), withName: withName });
    }
  };
  const entity = model.entities[ui.aggregate];
  Object.values(entity.fields).forEach(function (f) { add(f, true); });
  Object.values(entity.relationships || []).forEach(function (rel) {
    if (rel.ownerSide && model.entities[rel.otherEntityName]) {
      Object.values(model.entities[rel.otherEntityName].fields).forEach(function (f) { add(f, true); });
    }
  });
  ui.inputs.forEach(function (input) {
    Object.values(model.inputs[input].fields).forEach(function (f) { add(f, false); });
  });
  return result;
}

/** Control for a field: 'select', 'date', 'number', 'textarea' or 'text'. */
function controlKind(field) {
  if (field.isEnum) return 'select';
  if (field.type === 'LocalDate') return 'date';
  if (field.type === 'Integer' || field.type === 'Long') return 'number';
  if (field.options && field.options.widget === 'textarea') return 'textarea';
  return 'text';
}

/** Scalar fields of the aggregate shown in the list, as columns. */
function listColumns(entity) {
  return Object.values(entity.fields).filter(function (f) {
    return !f.isArray && !f.isEntity && !(f.options && f.options.json);
  });
}

function _lower(name) {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function _required(field) {
  return !!(field.validations && field.validations.required);
}

/** Expression for the form state (a string) of a field of the aggregate, read from `ref`. */
function formValueExpr(field, ref) {
  const required = _required(field);
  if (field.isEnum) {
    return required ? _lower(field.type) + 'Name(' + ref + ')' : ref + " == null ? '' : " + _lower(field.type) + 'Name(' + ref + ')';
  }
  if (field.type === 'LocalDate' || field.type === 'BigDecimal') return required ? ref : ref + " ?? ''";
  if (field.type === 'Integer' || field.type === 'Long') {
    return required ? 'String(' + ref + ')' : ref + " == null ? '' : String(" + ref + ')';
  }
  return ref;
}

/** Expression for the domain value of a field, converted from the form state `form.<name>`; may push issues. */
function writeValueExpr(field, entity, options) {
  const model = options.data.root.zdl;
  const required = _required(field);
  const ref = 'form.' + field.name;
  if (field.isEnum) {
    const members = Object.values(model.enums[field.type].values).map(function (m) { return m.name; });
    if (entity && entity.lifecycle && entity.lifecycle.field === field.name) {
      return _lower(field.type) + 'FromName(' + ref + ') ?? ' + field.type + '.' + entity.lifecycle.initial;
    }
    const names = members.length > 1 ? members.slice(0, -1).join(', ') + ' or ' + members[members.length - 1] : members[0];
    const call = 'parseEnum(issues, \'' + field.name + '\', ' + ref + ', ' + _lower(field.type) + 'FromName, \'' + names + '\', ' + required + ')';
    return call + ' ?? ' + (required ? field.type + '.' + members[0] : 'null');
  }
  if (field.type === 'BigDecimal') {
    const call = "parseDecimal(issues, '" + field.name + "', " + ref + ')';
    return required ? call + " ?? ''" : call;
  }
  if (field.type === 'LocalDate') {
    const call = "parseDate(issues, '" + field.name + "', " + ref + ')';
    return required ? call + " ?? ''" : call;
  }
  if (field.type === 'Integer' || field.type === 'Long') {
    const call = "parseNumber(issues, '" + field.name + "', " + ref + ')';
    return required ? call + ' ?? 0' : call;
  }
  return ref;
}

/** form-data.ts functions the scalar fields of the aggregate form and the input forms need. */
function formParsers(ui, options) {
  const model = options.data.root.zdl;
  const entity = model.entities[ui.aggregate];
  const used = [];
  const add = function (name) { if (used.indexOf(name) < 0) used.push(name); };
  const check = function (field, skipLifecycle) {
    if (field.isArray || field.isEntity || (field.options && field.options.json)) return;
    if (skipLifecycle && entity.lifecycle && entity.lifecycle.field === field.name) return;
    if (field.isEnum) add('parseEnum');
    if (field.type === 'LocalDate') add('parseDate');
    if (field.type === 'BigDecimal') add('parseDecimal');
    if (field.type === 'Integer' || field.type === 'Long') add('parseNumber');
  };
  Object.values(entity.fields).forEach(function (f) { check(f, true); });
  ui.inputs.forEach(function (input) {
    Object.values(model.inputs[input].fields).forEach(function (f) { check(f, false); });
  });
  return used.sort();
}

/** Enum types of the columns of the list (aggregate scalar fields), once each. */
function listEnums(entity) {
  const names = [];
  listColumns(entity).forEach(function (f) {
    if (f.isEnum && names.indexOf(f.type) < 0) names.push(f.type);
  });
  return names;
}

/** fields.tsx components the form view uses, as a sorted list of names. */
function formComponents(ui, options) {
  const model = options.data.root.zdl;
  const entity = model.entities[ui.aggregate];
  const used = [];
  const add = function (name) { if (used.indexOf(name) < 0) used.push(name); };
  const component = function (field) {
    const kind = controlKind(field);
    add(kind === 'select' ? 'SelectField' : kind === 'textarea' ? 'TextAreaField' : 'TextField');
  };
  Object.values(entity.fields).forEach(function (field) {
    if (entity.lifecycle && entity.lifecycle.field === field.name) return;
    if (field.options && field.options.json) {
      Object.values(model.entities[field.type].fields).forEach(component);
    } else if (!field.isArray && !field.isEntity) {
      component(field);
    }
  });
  Object.values(entity.relationships || []).forEach(function (rel) {
    if (rel.ownerSide && model.entities[rel.otherEntityName]) {
      Object.values(model.entities[rel.otherEntityName].fields).forEach(component);
    }
  });
  ui.inputs.forEach(function (input) {
    Object.values(model.inputs[input].fields).forEach(component);
  });
  return used.sort();
}

/** `disabled` expression of a field of the aggregate form: fields the update method does not change are disabled once the entity exists. */
function disabledExpr(field, ui) {
  return isEditable(field, ui) ? '' : 'props.id != null';
}
