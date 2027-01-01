// The rules of the model that the generated code does not enforce yet: the pages show them with the option showRules.

/** True when the project shows its pending rules and a service with @ui has any. */
function rulesAreShown(showRules, zdl) {
  return showRules === true && uiPlans(zdl).some(function (plan) { return rulesOf(plan, zdl).length > 0; });
}

/** The plans of the services with rules to show: one class <Name>Rules for each. */
function rulesPlans(showRules, zdl) {
  return showRules === true ? uiPlans(zdl).filter(function (plan) { return rulesOf(plan, zdl).length > 0; }) : [];
}

/** The rules of a service, each once: { name, text, methods }, `methods` are those whose pages show it. */
function rulesOf(plan, zdl) {
  const rules = {};
  plan.commands.concat(plan.list || [], plan.get || []).forEach(function (m) {
    _ofMethod(m, zdl).forEach(function (rule) {
      const key = _ruleKey(rule);
      const text = helpers.zdl.ruleText(rule);
      rules[key] = rules[key] || { name: String(rule.name), text: javaString(text || helpers.naming.humanize(rule.name)), methods: [] };
      if (rules[key].methods.indexOf(m.name) < 0) {
        rules[key].methods.push(m.name);
      }
    });
  });
  return Object.values(rules);
}

/** The Java expression with the pending rules of a page, or null when it has none or the project does not show them. */
function rulesOfPage(page, zdl, showRules) {
  if (showRules !== true) {
    return null;
  }
  const plan = page.plan;
  const buttons = plan.actions.filter(function (a) { return !a.input; }); // the others have their own page
  const call = function (methods) {
    const names = methods.filter(function (m) { return m && _ofMethod(m, zdl).length > 0; }).map(function (m) { return javaString(m.name); });
    return names.length > 0 ? plan.name + 'Rules.of(' + names.join(', ') + ')' : null;
  };
  if (page.kind === 'list') {
    return call([plan.list]);
  }
  if (page.kind === 'command') {
    return call([page.command]);
  }
  const onNew = page.create ? call([page.create]) : null;
  const onDetail = page.kind === 'details' || page.update ? call([plan.get, page.update].concat(buttons)) : null;
  return page.create && page.update && (onNew || onDetail) ? 'view.isNew() ? ' + (onNew || 'List.of()') + ' : ' + (onDetail || 'List.of()') : onNew || onDetail;
}

/** The Java expression of the message after a command, with the rules that nobody checked. */
function javaFlash(command, plan, zdl, showRules) {
  const text = javaString(command.done);
  return showRules === true && _ofMethod(command, zdl).length > 0
    ? plan.name + 'Rules.notChecked(' + text + ', ' + javaString(command.name) + ')' : text;
}

// --- Private

// those that the method names, those of its input, and those of what its page shows: the aggregate, or an output made for a list
function _ofMethod(item, zdl) {
  const returned = String(item.method.returnType);
  const isShown = item.role === 'get' || (item.role === 'list' && (zdl.outputs || {})[returned]);
  return [].concat(
    Array.from(helpers.zdl.methodRules(item.method, zdl)), item.input ? _ofType(item.input, zdl) : [], isShown ? _ofType(returned, zdl) : []);
}

// of an entity, without those that a command names: they are on the page of that command
function _ofType(type, zdl) {
  const rules = Array.from(helpers.zdl.typeRules(type, zdl));
  if (!zdl.entities[type]) {
    return rules;
  }
  const named = Object.values(zdl.services).flatMap(function (s) { return Object.values(s.methods); })
      .flatMap(function (m) { return Array.from(helpers.zdl.methodRules(m, zdl)).map(_ruleKey); });
  return rules.filter(function (rule) { return named.indexOf(_ruleKey(rule)) < 0; });
}

function _ruleKey(rule) {
  return (rule.aggregate ? rule.aggregate + '.' : '') + rule.name;
}
