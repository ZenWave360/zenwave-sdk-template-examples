// The Java form objects: what a page edits, with Bean Validation. The fields come from `ui.formModel`; here, their Java types
// and annotations.

/** The form classes of all the services: one for the form of an aggregate, one for each input of a command. Each is written once. */
function javaForms(zdl) {
  const forms = {};
  uiPlans(zdl).forEach(function (plan) {
    plan.pages.filter(function (page) { return page.kind === 'form' || page.kind === 'command'; }).forEach(function (page) {
      const className = javaFormClass(page, plan);
      forms[className] = forms[className] || javaForm(className, page.form, zdl);
    });
  });
  return Object.values(forms);
}

/** The form class of a page: `CustomerForm` for the aggregate, `PauseInputForm` for an input. */
function javaFormClass(page, plan) {
  return (page.form.type === plan.entity.name ? plan.name : page.form.type) + 'Form';
}

/** A form class: its fields, and a nested class for each nested type. */
function javaForm(className, form, zdl) {
  const objects = _objectTypes(form);
  return {
    className: className, type: form.type, enums: javaEnums(form), fields: form.items.map(function (i) { return _field(i, zdl); }),
    groups: form.types.map(function (t) { return _group(t, objects.indexOf(t.type) >= 0, zdl); }),
  };
}

/** The enums of a form, those of its nested types included. */
function javaEnums(form) {
  const enums = [];
  _allItems(form).forEach(function (i) {
    if (i.field && i.field.isEnum && enums.indexOf(String(i.field.type)) < 0) {
      enums.push(String(i.field.type));
    }
  });
  return enums;
}

/** True when a form has an Instant: its control has no zone, and the mapper converts it. */
function javaHasInstant(form) {
  return _allItems(form).some(function (i) { return i.field && String(i.field.type) === 'Instant'; });
}

/** The Java type of the ids. */
function javaIdType(zdl) {
  const config = zdl.config || {};
  return config.idJavaType ? String(config.idJavaType) : String(config.persistence) === 'mongodb' ? 'String' : 'Long';
}

// --- Private

function _allItems(form) {
  return form.types.reduce(function (all, type) { return all.concat(type.items); }, form.items);
}

// the nested types that are a group of controls somewhere, and not only rows
function _objectTypes(form) {
  return _allItems(form).filter(function (i) { return i.kind === 'object'; }).map(function (i) { return i.type; });
}

function _group(type, isObject, zdl) {
  const named = function (names) { return names.map(function (n) { return type.items.filter(function (i) { return i.name === n; })[0]; }); };
  const isPlain = function (i) { return i.kind !== 'object'; };
  const names = function (items) { return items.map(function (i) { return i.name; }).join(', '); };
  const required = named(type.requiredNames);
  return {
    className: type.type + 'Form', isObject: isObject, fields: type.items.map(function (i) { return _field(i, zdl); }),
    plainNames: names(type.items.filter(isPlain)), objects: type.items.filter(function (i) { return !isPlain(i); }),
    checksComplete: isObject && type.optional && required.length > 0,
    requiredNames: names(required.filter(isPlain)), requiredObjects: required.filter(function (i) { return !isPlain(i); }),
  };
}

// { name, type, annotations, value, isOptionalObject }
function _field(item, zdl) {
  const list = function (type) { return { name: item.name, type: 'List<' + type + '>', value: 'new ArrayList<>()' }; };
  if (item.kind === 'rows') {
    return Object.assign(list(item.type + 'Form'), { annotations: ['@Valid'].concat(_size(item.validations)) });
  }
  if (item.kind === 'object') {
    const type = item.type + 'Form';
    return { name: item.name, type: type, value: 'new ' + type + '()', annotations: ['@Valid'], isOptionalObject: !item.required };
  }
  const zdlType = item.kind === 'ref' ? javaIdType(zdl) : String(item.field.type);
  const type = zdlType === 'Instant' ? 'LocalDateTime' : zdlType;
  if (item.kind === 'values') {
    return Object.assign(list(type), { annotations: _size(item.validations).concat(_dateFormat(zdlType)) });
  }
  return { name: item.name, type: type, annotations: _constraints(item, zdlType).concat(_dateFormat(zdlType)) };
}

function _constraints(item, type) {
  const v = item.validations;
  const annotations = item.required ? [type === 'String' ? '@NotBlank' : '@NotNull'] : [];
  const limit = function (name, validation) {
    return type === 'BigDecimal' ? '@Decimal' + name + '("' + validation.value + '")' : '@' + name + '(' + validation.value + ')';
  };
  return annotations.concat(
    _size(v),
    v.pattern ? '@Pattern(regexp = "' + v.pattern.value + '")' : [],
    v.min ? limit('Min', v.min) : [],
    v.max ? limit('Max', v.max) : []);
}

function _size(validations) {
  const limits = [].concat(
    validations.minlength ? 'min = ' + validations.minlength.value : [],
    validations.maxlength ? 'max = ' + validations.maxlength.value : []);
  return limits.length > 0 ? ['@Size(' + limits.join(', ') + ')'] : [];
}

function _dateFormat(type) {
  if (type === 'LocalDate') {
    return ['@DateTimeFormat(iso = DateTimeFormat.ISO.DATE)'];
  }
  return type === 'LocalDateTime' || type === 'Instant' ? ['@DateTimeFormat(pattern = "yyyy-MM-dd\'T\'HH:mm")'] : [];
}
