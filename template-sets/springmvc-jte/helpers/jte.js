// The jte code of a page (framework.js): URLs, controls and values. Nothing of Thymeleaf or of Java classes.

/** A URL of the service as text of an attribute: `/subscriptions/${view.id()}/pause`. */
function jteUrl(route, plan) {
  return _base(plan) + javaWithKey(route, '/${view.id()}');
}

/** The same URL as a Java expression: `"/subscriptions/" + view.id() + "/pause"`. */
function jteUrlValue(route, plan) {
  const text = (plan.pathVars.length > 0 ? 'base + "' : '"' + plan.path) + javaWithKey(route, '/" + view.id() + "') + '"';
  return text.replace(/ \+ ""$/, '');
}

/** The URL to go back to from the page of a command: the detail page, else the list, else none. */
function jteBackUrl(page) {
  const plan = page.plan;
  const toDetails = plan.get && page.command.key.length > 0;
  return toDetails ? jteUrl(plan.get.route, plan) : jteListUrl(plan);
}

/** The URL of the list, or null without one. */
function jteListUrl(plan) {
  return plan.list ? jteUrl(plan.list.route, plan) : null;
}

/** The title of the form of the aggregate, a Java expression: one text, or the one of a new and of an existing one. */
function jteFormTitle(page) {
  return _byNew(page, page.create && javaString(page.create.title), page.update && javaString(page.update.title));
}

/** The text of the button that sends it: a Java expression when it changes, else `null`, as the one of `create` or `update` is enough. */
function jteFormSubmit(page) {
  const create = page.create && javaString(page.create.submit);
  const update = page.update && javaString(page.update.submit);
  return create && update && create !== update ? _byNew(page, create, update) : null;
}

/** The URL where the form of the aggregate is sent. */
function jteFormAction(page) {
  return _byNew(page, page.create && jteUrlValue(page.create.route, page.plan), page.update && jteUrlValue(page.update.route, page.plan));
}

/** The button of an action: its `url`, and `guard`, the condition to show it, null when it always shows (`indent` inside its @if). */
function jteAction(action, plan) {
  const guard = javaGuard(action, plan);
  return { url: jteUrl(action.route, plan), guard: guard ? 'view.' + guard + '()' : null, indent: guard ? '  ' : '' };
}

/**
 * The controls of some items, in order, with the objects flattened: { open, legend, error } starts the fieldset of an object, { close }
 * ends it, and { component, args } is one control. `row` is the variable of the row, null in the form itself.
 */
function jteControls(items, row) {
  const controls = [];
  const name = function (path) { return row ? 'path + ".' + path + '"' : '"' + path + '"'; };
  const add = function (list, prefix, getter, indent) {
    list.forEach(function (i) {
      const path = prefix + i.name;
      if (i.kind === 'object') {
        controls.push({ open: true, indent: indent, legend: helpers.naming.humanize(i.name), error: !i.required && i.requiredNames.length > 0 ? name(path + '.complete') : null });
        add(i.items, path + '.', getter + '.' + javaGetter(i.name), indent + '  ');
        controls.push({ close: true, indent: indent });
      } else if (i.kind !== 'rows') {
        controls.push(Object.assign({ indent: indent }, _control(i, name(path), getter + '.' + javaGetter(i.name))));
      }
    });
  };
  add(items, '', row || 'form', '');
  return controls;
}

/**
 * The same for a page that is read: { open, legend, condition } and { close } of an object, and { label, value } of each value.
 * `source` is the variable that has them.
 */
function jteValues(items, source) {
  const values = [];
  const add = function (list, getter, indent) {
    list.forEach(function (i) {
      const value = function (label, text) { values.push({ indent: indent, label: helpers.naming.humanize(label), value: _text(text) }); };
      if (i.kind === 'object') {
        const object = getter + '.' + javaGetter(i.name);
        values.push({ open: true, indent: indent, legend: helpers.naming.humanize(i.name), condition: object + ' != null' });
        add(i.items, object, indent + '    ');
        values.push({ close: true, indent: indent });
      } else if (i.kind === 'ref') {
        const other = getter + '.' + javaGetter(i.relationship);
        value(i.relationship, other + ' == null ? null : ' + other + '.getId()');
      } else if (i.kind !== 'rows') {
        value(i.name, getter + '.' + javaGetter(i.name));
      }
    });
  };
  add(items, source, '');
  return values;
}

/** The columns of a table of rows: { label, value }. The objects of a row are flattened. */
function jteColumns(items, row) {
  const columns = [];
  const add = function (list, getter, label, condition) {
    list.forEach(function (i) {
      const value = getter + '.' + javaGetter(i.name);
      if (i.kind === 'object') {
        add(i.items, value, label + i.name + '.', condition + value + ' == null ? null : ');
      } else if (i.kind !== 'rows') {
        columns.push({ label: helpers.naming.humanize(label + i.name), value: _text(condition + value) });
      }
    });
  };
  add(items, row, '', '');
  return columns;
}

/** A cell of the list: the value of a column as text. */
function jteCell(field, row) {
  const value = row + '.' + javaGetter(field.name);
  return field.type === 'String' ? value : _text(value);
}

/** The URL of the detail page of a row, or null without one. */
function jteRowUrl(page) {
  const row = page.row;
  const key = row.key.map(function (k) { return '/${' + row.name + '.' + javaGetter(k) + '}'; }).join('');
  return row.key.length === 0 ? null : _base(page.plan) + javaWithKey(page.plan.get.route, key);
}

/** The items of a form that are a collection: a fieldset, or a table in a page that is read. `variable` is the one of a row. */
function jteRows(form) {
  return form.items.filter(function (i) { return i.kind === 'rows'; })
      .map(function (i) { return Object.assign({ variable: helpers.naming.asInstanceName(i.type), label: helpers.naming.humanize(String(i.type).replace(/Input$/, '')) }, i); });
}

/** The parts of a page that htmx asks for alone: the results of a list, the collections of a form. */
function jteFragments(page) {
  if (page.kind === 'list') {
    return ['results'];
  }
  return page.kind === 'details' ? [] : jteRows(page.form).map(function (r) { return r.name; });
}

// --- Private

function _text(value) {
  return 'FormErrors.text(' + value + ')';
}

function _base(plan) {
  return plan.pathVars.length > 0 ? '${base}' : plan.path;
}

function _byNew(page, create, update) {
  return create && update ? 'view.isNew() ? ' + create + ' : ' + update : create || update;
}

const _INPUT_TYPES = { decimal: 'number' };

// one component call: { component, args }
function _control(item, name, getter) {
  const isList = item.kind === 'values';
  const kind = isList ? 'text' : item.kind === 'ref' ? 'text' : String(uiControlKind(item.field));
  const isSelect = kind === 'select' && item.field.isEnum;
  const component = isSelect ? 'select' : kind === 'textarea' || kind === 'checkbox' ? kind : 'input';
  const limits = isList ? {} : item.validations;
  const args = ['errors = errors', 'field = ' + name, 'label = "' + helpers.naming.humanize(item.name) + (isList ? ' (comma separated)' : '') + '"',
    'value = errors.value(' + name + ', ' + getter + ')'];
  const limit = function (names, quote) {
    names.forEach(function (n) { if (limits[n]) args.push(n + ' = ' + quote + limits[n].value + quote); });
  };
  if (isSelect) {
    args.push('options = view.' + helpers.naming.asInstanceName(item.field.type) + 'Options()');
  }
  if (component === 'input' && kind !== 'text' && kind !== 'select') {
    args.push('type = "' + (_INPUT_TYPES[kind] || kind) + '"');
  }
  if (component !== 'checkbox' && item.required && !isList) {
    args.push('required = true');
  }
  if (kind === 'text' || kind === 'textarea' || kind === 'email') {
    limit(['minlength', 'maxlength'], '');
  }
  if (kind === 'number' || kind === 'decimal') {
    limit(['min', 'max'], '"');
  }
  if (kind === 'decimal') {
    args.push('step = "any"');
  }
  return { component: component, args: args.join(', ') };
}
