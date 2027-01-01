// The rules of the model that nothing checks yet: the screens show them with the option showRules.

/** The rules of each screen of a service: [{ name, rules: [{ name, text }] }], `name` is the method of the screen. */
function rulesOfPlan(plan, zdl) {
  const ofMethod = function (m) { return Array.from(helpers.zdl.methodRules(m.method, zdl)); };
  const screen = function (m, rules) {
    return { name: m.name, rules: _once(rules).map(function (r) {
      return { name: _ruleKey(r), text: contractString(helpers.zdl.ruleText(r) || helpers.naming.humanize(r.name)) };
    }) };
  };
  const screens = [];
  if (plan.list) { // the rules of an aggregate are on its detail
    const row = String(plan.list.method.returnType);
    screens.push(screen(plan.list, ofMethod(plan.list).concat((zdl.outputs || {})[row] ? _ofType(row, zdl) : [], _ofType(plan.list.input, zdl))));
  }
  if (plan.get) { // and those of its buttons: the other commands have a form of their own
    const buttons = plan.actions.filter(function (a) { return !a.input; });
    screens.push(screen(plan.get, ofMethod(plan.get).concat(_ofType(plan.entity.name, zdl), buttons.flatMap(ofMethod))));
  }
  plan.commands.filter(function (c) { return c.input; }).forEach(function (c) {
    screens.push(screen(c, ofMethod(c).concat(_ofType(c.input, zdl))));
  });
  return screens.filter(function (s) { return s.rules.length > 0; });
}

// --- Private

// of an entity, without those that a command names: they are on the screen of that command
function _ofType(type, zdl) {
  const rules = type ? Array.from(helpers.zdl.typeRules(type, zdl)) : [];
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

function _once(rules) {
  const keys = rules.map(_ruleKey);
  return rules.filter(function (r, i) { return keys.indexOf(_ruleKey(r)) === i; });
}
