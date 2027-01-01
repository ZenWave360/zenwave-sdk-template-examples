// Sample data of the generated tests.

/** A text that matches a simple pattern (classes, literals, groups and repetitions), or null. */
function _sampleOf(pattern) {
  let i = 0;
  function pickFrom(test) {
    const all = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -_.,:;@#+/*()[]{}<>=!?%&';
    for (let k = 0; k < all.length; k++) if (test.test(all[k])) return all[k];
    return null;
  }
  function atom() {
    const ch = pattern[i];
    if (ch === '(') {
      i += 1;
      if (pattern[i] === '?') { if (pattern[i + 1] !== ':') return null; i += 2; }
      const value = alternatives();
      if (value === null || pattern[i] !== ')') return null;
      i += 1;
      return value;
    }
    if (ch === '[') {
      let end = i + 1;
      while (end < pattern.length && pattern[end] !== ']') end += pattern[end] === '\\' ? 2 : 1;
      const cls = pattern.slice(i, end + 1);
      i = end + 1;
      return pickFrom(new RegExp('^' + cls + '$'));
    }
    if (ch === '\\') {
      const two = pattern.slice(i, i + 2);
      i += 2;
      return /[a-zA-Z]/.test(two[1]) ? pickFrom(new RegExp('^' + two + '$')) : two[1];
    }
    i += 1;
    if (ch === '^' || ch === '$') return '';
    return ch === '.' ? 'a' : ch;
  }
  function sequence() {
    let out = '';
    while (i < pattern.length && pattern[i] !== '|' && pattern[i] !== ')') {
      const value = atom();
      if (value === null) return null;
      let times = 1;
      if (pattern[i] === '*' || pattern[i] === '?') { times = 0; i += 1; }
      else if (pattern[i] === '+') i += 1;
      else if (pattern[i] === '{') {
        const m = /^\{(\d+)(,\d*)?\}/.exec(pattern.slice(i));
        if (!m) return null;
        times = Number(m[1]);
        i += m[0].length;
      }
      if (pattern[i] === '?') i += 1;
      for (let k = 0; k < times; k++) out += value;
    }
    return out;
  }
  function alternatives() {
    const first = sequence();
    while (first !== null && pattern[i] === '|') { i += 1; if (sequence() === null) return null; }
    return first;
  }
  const sample = alternatives();
  return sample !== null && i === pattern.length && new RegExp(pattern).test(sample) ? sample : null;
}

/** A value of a field that is not a text: as Blood, as JSON and in a form. It meets the limits of the field. */
function _sample(field, rule, enums) {
  if (field.enumName) { const first = enums.filter(function (e) { return e.name === field.enumName; })[0].names[0]; return { blood: field.blood + '.' + first, json: '"' + first + '"', form: first }; }
  const type = field.blood.replace('app.runtime.', '');
  if (type === 'bool') return { blood: 'true', json: 'true', form: 'true' };
  if (type === 'Date') return { blood: 'app.runtime.Date { value: std.time.Date { year: 2026, month: 2, day: 3 } }', json: '"2026-02-03"', form: '2026-02-03' };
  if (type === 'Instant') return { blood: 'app.runtime.Instant { value: std.time.Timestamp { ns: 1_770_112_800_500_000_000 } }', json: '"2026-02-03T10:00:00.5Z"', form: '2026-02-03T10:00' };
  if (type === 'Uuid') return { blood: 'app.runtime.Uuid { value: std.Uuid { hi: 1, lo: 2 } }', json: '"00000000-0000-0001-0000-000000000002"', form: '00000000-0000-0001-0000-000000000002' };
  let n = 7;
  if (rule.max !== '' && n > Number(rule.max)) n = Math.floor(Number(rule.max));
  if (rule.min !== '' && n < Number(rule.min)) n = Math.ceil(Number(rule.min));
  return { blood: _number(type, n), json: String(n), form: String(n) };
}

/** A value of a nested type: as Blood (`blood`), as the DTO of the contract (`dto`) and as JSON. Null without a sample. */
function _structure(field, enums, property) {
  if (!field.nested) return { blood: '["one", "two"]', dto: _someDto(property, '["one", "two"]'), json: '["one","two"]' };
  const schema = property ? property.itemDto || property.objectDto : null;
  const parts = field.nested.fields.map(function (f) {
    const p = schema ? dtoProperty(schema, f.name) : null;
    if (f.structured) { const inner = _structure(f, enums, p); return inner && { f: f, p: p, blood: _some(f, inner.blood), dto: inner.dto, json: inner.json }; }
    const rule = _both(f, p);
    const text = f.text ? _findSample(rule, p) : '';
    if (text === undefined) return null;
    if (!f.text) { const v = _sample(f, rule, enums); return { f: f, p: p, blood: _some(f, v.blood), dto: _some(f, v.blood), json: v.json }; }
    const value = f.distinct ? _uniqueText(rule) : bloodDollars(JSON.stringify(text));
    return value && { f: f, p: p, blood: _some(f, value), dto: _some(f, value), json: JSON.stringify(text) };
  });
  if (parts.some(function (x) { return !x; })) return null;
  const make = function (type, kind) { return type + ' { ' + parts.map(function (x) { return (kind === 'dto' ? x.p.snake : x.f.snake) + ': ' + x[kind]; }).join(', ') + ' }'; };
  const wrap = function (v) { return field.many ? '[' + v + ']' : v; };
  const namespace = field.nested.type.replace(/\.[^.]*$/, '');
  return {
    blood: wrap(make(field.nested.type, 'blood')), dto: schema ? _someDto(property, wrap(make(namespace + '.api.' + schema.name, 'dto'))) : '',
    json: wrap('{' + parts.map(function (x) { return JSON.stringify(x.f.name) + ':' + x.json; }).join(',') + '}'),
  };
}

function _someDto(property, value) { return property && property.optional ? '.Some(' + value + ')' : value; }

function _number(type, n) { return type === 'Decimal' ? 'app.runtime.Decimal { value: decimal.Decimal.from_i64(' + n + ') }' : String(n); }

/** The narrowest of two limits, as text. */
function _limit(a, b, pick) { return a === '' ? b : b === '' ? a : String(pick(Number(a), Number(b))); }

/** What a value must meet in the API: the constraints of the contract, and then the ones of the ZDL. */
function _both(field, property) {
  const s = property ? property.schema : {};
  const max = [field.maxlength, Number(s.maxLength || 0)].filter(function (v) { return v; }).sort(function (a, b) { return a - b; });
  return {
    name: field.name, snake: field.snake, where: field.where, text: field.text, optional: field.optional, blood: field.blood,
    min: _limit(field.min, textOf(s.minimum), Math.max), max: _limit(field.max, textOf(s.maximum), Math.min),
    minlength: Math.max(field.minlength, Number(s.minLength || 0)), maxlength: max[0] || 0,
    minItems: field.minItems || 0, maxItems: field.maxItems || 0, structured: !!field.structured,
    patterns: [field.pattern, s.pattern].filter(function (v, k, all) { return v && all.indexOf(v) === k; }),
  };
}

function _repeat(text, times) { let out = ''; for (let k = 0; k < times; k++) out += text; return out; }

function _valid(rule, text) {
  return text.length >= rule.minlength && (!rule.maxlength || text.length <= rule.maxlength)
    && rule.patterns.every(function (p) { return new RegExp(p).test(text); });
}

function _findSample(rule, property) {
  const example = property && property.schema.example;
  const candidates = [example].concat(rule.patterns.map(function (p) { return _sampleOf(p); }), rule.patterns.length ? []
    : [(rule.name + _repeat('a', rule.minlength - rule.name.length)).slice(0, rule.maxlength || Math.max(rule.minlength, rule.name.length))]);
  if (!rule.patterns.length) candidates.shift();
  return candidates.filter(function (c) { return typeof c === 'string' && _valid(rule, c); })[0];
}

function _sampleText(rule, property) {
  const sample = _findSample(rule, property);
  if (sample === undefined) refuse(rule.where, 'no sample value was found for its constraints: add a valid `example` to the property in openapi.yml');
  return sample;
}

/** Values that the rules refuse: one for each constraint. */
function _wrongValues(rules) {
  const lines = [];
  rules.filter(function (r) { return r.text; }).forEach(function (r) {
    const add = function (v) { lines.push({ field: r.name, value: r.snake + ': ' + _some(r, v) }); };
    if (r.minlength) add('"' + _repeat('a', r.minlength - 1) + '"');
    if (r.maxlength) add('app.testing.long_text(' + (r.maxlength + 1) + ')');
    add('"a\\0b"');
    r.patterns.forEach(function (p) {
      const wrong = ['', ' ', '!', 'a', '0'].filter(function (v) { return !new RegExp(p).test(v); })[0];
      if (wrong !== undefined) add('"' + wrong + '"');
    });
  });
  rules.filter(function (r) { return !r.text && !r.structured; }).forEach(function (r) {
    const type = r.blood.replace('app.runtime.', '');
    if (r.min !== '') lines.push({ field: r.name, value: r.snake + ': ' + _some(r, _number(type, Math.ceil(Number(r.min)) - 1)) });
    if (r.max !== '') lines.push({ field: r.name, value: r.snake + ': ' + _some(r, _number(type, Math.floor(Number(r.max)) + 1)) });
  });
  return lines;
}

function _some(field, value) { return field.optional ? '.Some(' + value + ')' : value; }

/** A text that can hold any name of up to 60 characters. */
function _roomy(r) { return r.text && !r.patterns.length && r.minlength <= 3 && (!r.maxlength || r.maxlength >= 60); }

/** A text that no other row has, or null when it does not fit in the field. */
function _uniqueText(rule) { return rule.patterns.length || rule.maxlength && rule.maxlength < 12 || rule.minlength > 12 ? null : 'app.testing.code()'; }

/** The data of the tests of the REST API of a service, or null: they need create, get and a long enough text without pattern. */
function testModel(service, zdl) {
  if (!service) return null;
  const doc = contractOf(zdl);
  if (!doc) return null;
  const model = restApi('service', service.name, doc, zdl);
  if (!model) return null;
  const op = {};
  model.operations.forEach(function (o) {
    ['create', 'get', 'update', 'delete', 'list'].forEach(function (r) { if (o.method && o.method[r] && !op[r]) op[r] = o; });
  });
  if (!op.create || !op.create.response || !op.get || !op.create.method.ofEntity || model.unique || op.create.body.name !== op.get.response.name || op.create.response.name !== op.get.response.name) return null;
  const update = op.update && op.update.body.name === op.create.body.name && op.update.response.name === op.create.body.name && op.update.checkVersion ? op.update : null;
  const dto = op.create.body;
  if (!dtoProperty(dto, 'id') || !dtoProperty(dto, 'id').optional || !dtoProperty(dto, 'version') || !dtoProperty(dto, 'version').optional) return null;

  const rules = model.fields.map(function (f) { return _both(f, dtoProperty(dto, f.name)); });
  const free = rules.filter(function (r) { return _roomy(r) && !r.optional; })[0];
  if (!free) return null;
  const marker = model.fields.filter(function (f) { return f.name === free.name; })[0];
  if (model.children.some(function (f) { return f.minItems; })) return null; // the ids of the children are not in the request
  const samples = model.fields.map(function (f, k) {
    const rule = rules[k];
    if (f.structured) {
      const p = dtoProperty(dto, f.name);
      const made = f.child ? { dto: _someDto(p, '[]'), json: '[]' } : _structure(f, model.enums, p);
      if (!made) refuse(f.where, 'no sample value was found for its constraints');
      return { name: f.name, snake: f.snake, field: f, value: made.dto, random: made.dto, json: made.json };
    }
    const text = f.text ? _sampleText(rule, dtoProperty(dto, f.name)) : '';
    const other = f.text ? null : _sample(f, rule, model.enums);
    const value = f.text ? bloodDollars(JSON.stringify(text)) : other.blood;
    const utf8 = 't.utf8(' + ((rule.maxlength || 254) - rule.minlength) + ').replace("\\0", "")';
    const random = f.text && rule.patterns.length ? value
      : f.text ? (rule.minlength ? '"' + _repeat('n', rule.minlength) + '${' + utf8 + '}"' : utf8)
      : f.blood === 'bool' ? 't.bool()'
      : f.blood === 'i32' ? 't.int_span(' + (rule.min || 'std.i32.MIN.to_i64()') + ', ' + (rule.max || 'std.i32.MAX.to_i64()') + ').to_i32()'
      : f.blood === 'i64' ? 't.int_span(' + (rule.min || 'std.i64.MIN') + ', ' + (rule.max || 'std.i64.MAX') + ')' : value;
    return {
      name: f.name, snake: f.snake, field: f,
      value: f.name === marker.name ? f.snake + '.clone()' : _some(f, value), random: _some(f, random),
      json: f.text ? JSON.stringify(text) : other.json,
    };
  });
  const required = samples.filter(function (s) { return !s.field.optional && (!s.field.isState || !dtoProperty(dto, s.name).optional); });
  required.sort(function (a, b) { return (a.field.structured ? 1 : 0) - (b.field.structured ? 1 : 0); });
  const body = function (values) { // JSON inside a Blood text
    return bloodDollars(JSON.stringify('{' + values.map(function (v) { return '"' + v.name + '":' + v.json; }).join(',') + '}'));
  };
  const last = required.filter(function (s) { return !s.field.isState && !s.field.structured; }).pop();
  if (last === required[0]) return null;
  const criteriaRules = op.list && model.criteria ? model.criteria.fields.map(function (f) { return _both(f, dtoProperty(op.list.body, f.name)); }) : [];
  const criteria = criteriaRules.filter(function (r) { return r.name === marker.name && _roomy(r); })[0];
  const bodyPath = function (o) { return bloodDollars((model.prefix === '/' ? '' : model.prefix) + o.path); };
  return {
    model: model, dto: dto.name, marker: marker, samples: samples, invalid: _wrongValues(rules),
    create: op.create, get: op.get, update: update, delete: op.delete, search: op.list && criteria ? op.list : null,
    createPath: bodyPath(op.create), removePath: op.delete ? bodyPath(op.delete).replace(/\{\w+\}/, '$id') : '',
    unknownPath: (model.prefix === '/' ? '' : model.prefix) + '/nothing-here',
    max: free.maxlength, missing: { field: last.name, body: body(required.filter(function (s) { return s !== last; })) },
    wrongType: { field: required[0].name, body: body(required.map(function (v, k) { return k ? v : { name: v.name, json: '[]' }; })) },
    createStatus: op.create.status, removeStatus: op.delete ? op.delete.status : '',
    contentOr: op.list && dtoProperty(op.list.response, 'content').optional ? '.unwrap_or([])' : '',
    pageValues: !op.list ? '' : [['totalElements', 3], ['totalPages', 2], ['number', 0], ['size', 2]].map(function (v) {
      const p = dtoProperty(op.list.response, v[0]);
      return p ? 'first.' + p.snake + ' == ' + (p.optional ? '.Some(' + v[1] + ')' : v[1]) : '';
    }).filter(function (v) { return v; }).join(' && '),
    secondCriteria: criteriaRules.filter(function (r) { return r.text && r.name !== marker.name && _valid(r, 'nobody'); })[0] || null,
  };
}

function hasApiTests(service, zdl) { return !!testModel(service, zdl); }

/**
 * The data of the tests of the commands, or null. Only from the ZDL: a service needs no operation in openapi.yml to have them.
 * They need create, get, a long enough text without pattern, and a sample of each pattern.
 */
function commandTest(service, zdl) { const t = _commandTest(service, zdl); return t && t.data; }

/** The same, and what gives a value to other commands: a helper cannot return a function. */
function _commandTest(service, zdl) {
  const model = aggregate(service, zdl);
  const role = function (r) { return model.methods.filter(function (m) { return m[r] && !m.unknown; })[0] || null; };
  const create = role('create');
  const get = role('get');
  if (!create || !create.returnsEntity || !get || !get.optional) return null;
  const fields = create.ofEntity ? model.fields : create.input.fields;
  const state = model.lifecycle;
  const start = state ? create.to || state.initial : '';
  const free = fields.filter(function (f) { return _roomy(_both(f, null)) && !f.optional && model.fields.some(function (x) { return x.name === f.name; }); })[0];
  if (!free) return null;
  const values = function (list, marker) {
    return list.map(function (f) {
      const rule = _both(f, null);
      if (f.structured) { const made = _structure(f, model.enums, null); return made && { snake: f.snake, value: _some(f, made.blood) }; }
      const text = f.text ? _findSample(rule, null) : '';
      if (text === undefined) return null;
      let value = f.isState ? '.' + start : f.text ? bloodDollars(JSON.stringify(text)) : _sample(f, rule, model.enums).blood;
      if (f.text && f.distinct) value = _uniqueText(rule);
      if (value === null) return null;
      return { snake: f.snake, value: f === marker ? f.snake + '.clone()' : _some(f, value) };
    });
  };
  const samples = values(fields, free);
  if (samples.some(function (s) { return !s; })) return null;
  const update = role('update');
  const searchable = model.search && model.search.paginated && model.criteria && model.criteria.fields.some(function (f) { return f.name === free.name && _roomy(_both(f, null)); });
  const key = function (m, from) { return m.key.fields.map(function (f) { return from + '.' + f.snake; }).join(', '); };
  const callArgs = function (m) { // of an action over `made`, or null without a sample
    const input = m.input ? values(m.input.fields, null) : [];
    return input.some(function (v) { return !v; }) ? null
      : [key(m, 'made')].concat(m.input ? [m.input.name + ' { ' + input.map(function (v) { return v.snake + ': ' + v.value; }).join(', ') + ' }'] : []).join(', ');
  };
  // the actions, from the first state: the ones that it allows change the state, and the others are refused
  const steps = !state ? [] : model.methods.filter(function (m) { return m.action && m.from.length && (!m.unknown || m.checksState); }).map(function (m) {
    const args = callArgs(m);
    if (args === null) return null;
    const allowed = m.from.indexOf(start) >= 0;
    return {
      fn: m.fn, args: args,
      moves: allowed && !!m.to && !m.unknown, refused: !allowed, to: state.optional ? '.Some(.' + m.to + ')' : '.' + m.to, maybe: m.optional,
    };
  }).filter(function (x) { return x && (x.moves || x.refused); });
  return { callArgs: callArgs, sampleOf: function (fields) { return values(fields, null); }, start: start, data: {
    model: model, type: create.inputType, marker: model.fields.filter(function (f) { return f.name === free.name; })[0], samples: samples,
    invalid: _wrongValues(fields.filter(function (f) { return !f.isState; }).map(function (f) { return _both(f, null); }))
      .concat(fields.filter(function (f) { return f.minItems; }).map(function (f) { return { field: f.name, value: f.snake + ': []' }; })),
    create: create, get: get, getKey: key(get, 'made'), update: update && update.ofEntity && update.optional && !update.guard && !free.naturalId ? update : null, updateKey: update ? key(update, 'made') : '',
    search: searchable ? model.search : null, searchWrong: searchable && !model.criteria.fields.filter(function (f) { return f.name === free.name; })[0].optional ? '"a\\0b"' : '.Some("a\\0b")', steps: steps, state: state,
  } };
}

function hasCommandTests(service, zdl) { return !!commandTest(service, zdl); }

/** Whether every value that `source` accepts is accepted by `target`, in what the sample data of the tests needs. */
function _accepts(target, source) {
  if (target.text) return (!target.pattern || target.pattern === source.pattern) && target.minlength <= source.minlength && (!target.maxlength || source.maxlength > 0 && source.maxlength <= target.maxlength);
  return (target.min === '' || source.min !== '' && Number(source.min) >= Number(target.min)) && (target.max === '' || source.max !== '' && Number(source.max) <= Number(target.max));
}

/**
 * The data of the tests of the events, or null. They need a create that publishes an event, and a complete listener of it that
 * calls the create of an aggregate with constraints that the sample data meets.
 */
function eventTest(zdl) {
  if (!hasEvents(zdl)) return null;
  const models = valuesOf(zdl.services).map(function (s) { return aggregate(s, zdl); });
  let found = null;
  valuesOf(zdl.services).forEach(function (service) {
    if (found) return;
    const made = _commandTest(service, zdl);
    if (!made) return;
    const test = made.data;
    models.forEach(function (consumer) {
      consumer.listeners.forEach(function (listener) {
        if (found || !listener.complete || !listener.method.create || listener.method.unknown || test.create.published.indexOf(listener.event.name) < 0) return;
        const fits = listener.mapped.every(function (x) {
          if (x.source.name === test.marker.name) return _roomy(_both(x.field, null));
          const own = test.model.fields.filter(function (f) { return f.name === x.source.name; })[0];
          return own ? own.structured || _accepts(x.field, own) : _accepts(x.field, { min: 1, max: '', text: false });
        });
        if (fits) found = { made: made, test: test, consumer: consumer, listener: listener };
      });
    });
  });
  if (!found) return null;
  const same = found.listener.mapped.filter(function (x) { return x.source.name === found.test.marker.name && x.field.text; })[0];
  const target = same && found.consumer.fields.filter(function (f) { return f.name === same.field.name; })[0];
  return {
    model: found.test.model, marker: found.test.marker, samples: found.test.samples, type: found.test.type, create: found.test.create, get: found.test.get, getKey: found.test.getKey,
    consumer: found.consumer, subscriber: found.consumer.namespace + '.' + found.listener.fn, copied: target || null,
    failure: found.consumer.namespace + '.' + found.consumer.error + '.Database',
    kept: _keptFailure(found.made, models, zdl),
  };
}

/** A command with @commitOn that the tests can call, the error, and an event with a listener that its body could publish before it fails. */
function _keptFailure(test, models, zdl) {
  const model = test.data.model;
  const listened = function (name) { return models.some(function (m) { return m.listeners.some(function (x) { return x.event.name === name; }); }); };
  let kept = null;
  valuesOf(zdl.services).forEach(function (service) {
    if (service.name !== model.service) return;
    model.methods.forEach(function (m) {
      if (kept || !m.commits.length || !m.action || m.unknown || m.from.length && m.from.indexOf(test.start) < 0) return;
      const args = test.callArgs(m);
      const error = m.commits[0];
      const output = error.payload ? model.outputs.filter(function (x) { return x.name === error.payload; })[0] : null;
      const values = output ? test.sampleOf(output.fields.filter(function (f) { return !f.optional; })) : [];
      if (args === null || values.some(function (v) { return !v; })) return;
      helpers.zdl.methodEvents(service.methods[m.name]).concat(keysOf(zdl.events)).forEach(function (name) {
        if (kept || !listened(name)) return;
        const event = eventModel(name, m.where, zdl);
        const payload = eventPayload(event, [{ ref: 'saved', id: 'saved.id', version: 'saved.version', fields: model.fields }]);
        if (payload.required.length) return;
        kept = {
          fn: m.fn, nothing: m.nothing, args: args, error: error, event: event, publish: publishCall(event, payload, model),
          failure: model.error + '.' + error.name + (output ? '(' + output.name + ' { ' + values.map(function (v) { return v.snake + ': ' + v.value; }).join(', ') + ' })' : ''),
          pattern: model.error + '.' + error.name + (output ? '(_)' : ''),
        };
      });
    });
  });
  return kept;
}

function hasEventTests(zdl) { return !!eventTest(zdl); }

function testModels(zdl) {
  return valuesOf(zdl.services).map(function (s) { return testModel(s, zdl); }).filter(function (t) { return t; });
}

/** Whether a test needs `app.testing.code()`: an aggregate with a text that cannot be repeated. */
function hasUniqueText(zdl) { return valuesOf(zdl.services).some(function (s) { return aggregate(s, zdl).unique; }); }

// ---------------------------------------------------------------- the pages

/** Values for a form, as text. `text` is the expression of the marker field. A list gets one row. */
function _formValues(form, web, marker, text) {
  const list = [];
  const value = function (f) {
    const rule = _both(f.field, null);
    const sample = f.field.text ? _findSample(rule, null) : _sample(f.field, rule, web.model.enums).form;
    if (sample === undefined) return null;
    return f.field.text && f.field.distinct ? _uniqueText(rule) : bloodDollars(JSON.stringify(sample));
  };
  form.fields.forEach(function (f) {
    if (f.rows) f.controls.forEach(function (g) { const v = value(g); list.push(v && { snake: g.input, value: '[' + v + ']' }); });
    else if (f.listed) list.push({ snake: f.snake, value: '"one"' });
    else { const v = f === marker ? text : value(f); list.push(v && { snake: f.snake, value: v }); }
  });
  if (form.hasRows) list.push({ snake: 'rows_shown', value: '"yes"' });
  return list;
}

/** The tests of the pages: one file for each service that has them. */
function webTests(zdl) { return uiPlans(zdl).map(function (plan) { return _webTest(webPlan(plan, zdl)); }).filter(function (t) { return t; }); }

/** The address of a command in a test, from the one of the page that is in `url`, or '' when it does not start with it. */
function _addressFrom(web, m) {
  const page = web.path + web.detailsPath + '/';
  return m.path.indexOf(page) === 0 ? '$url/' + m.path.slice(page.length) : '';
}

/** The data of the tests of the pages, or null: they need a create that returns the aggregate, a text that can hold any name and a sample of each pattern. */
function _webTest(web) {
  const create = web.creates.filter(function (m) { return !m.unknown && m.returnsEntity; })[0];
  if (!create) return null;
  const form = create.form;
  const rules = form.fields.map(function (f) { return _both(f.field, null); });
  const marker = form.fields.filter(function (f, k) {
    return f.text && !f.grouped && !f.field.optional && _roomy(rules[k]) && web.columns.some(function (c) { return c.name === f.name; });
  })[0];
  if (!marker) return null;
  const test = { web: web, create: create, marker: marker, samples: _formValues(form, web, marker, 'name.clone()') };
  if (test.samples.some(function (x) { return !x || x.value === null; })) return null;
  test.random = test.samples.some(function (x) { return x.value.indexOf('app.testing.') === 0; });
  const wrong = [];
  form.fields.forEach(function (f, k) {
    if (f === marker || f.field.structured || f.grouped || f.field.naturalId || !(f.text || f.number || f.typed)) return;
    if (f.number || f.typed) wrong.push({ snake: f.snake, value: '"!"' });
    rules[k].patterns.forEach(function (p) {
      const text = ['!', ' ', 'a', '0'].filter(function (v) { return !new RegExp(p).test(v) && !(f.field.optional && !v.trim()); })[0];
      if (text) wrong.push({ snake: f.snake, value: '"' + text + '"' });
    });
  });
  const update = web.update;
  test.update = !!update && !update.ownUrl && update.form === form && !update.guard && !update.unknown && !update.options.ui && !marker.field.naturalId;
  test.opens = !create.options.ui;
  const gone = web.actions.filter(function (m) { return m.role === 'delete' && !m.unknown && !m.options.ui && !m.guard && _addressFrom(web, m); })[0];
  test.delete = gone ? { url: _addressFrom(web, gone), notice: gone.notice } : null;
  test.incomplete = form.fields.some(function (f) { return f !== marker && !f.checkbox; });
  test.wrong = wrong[0] || null;
  test.rowTest = form.rowLists.filter(function (x) { return !x.field.maxItems || x.field.maxItems > 1; })[0] || null;
  test.finds = web.search.paginated && !create.options.ui && web.columns[0].name === marker.name && web.criteria.some(function (c) { return c.snake === marker.snake; });
  test.title = bloodText(web.pageTitle);
  test.createTitle = bloodText(create.title);
  // an action that the first state allows, and what the pages show after it
  const state = web.model.lifecycle;
  const start = state ? create.to || state.initial : '';
  const step = !state ? null : web.actions.filter(function (m) {
    return m.from.indexOf(start) >= 0 && m.to && m.to !== start && !m.unknown && !m.options.ui && !m.nothing && !m.filled && _addressFrom(web, m);
  })[0];
  if (step) {
    const names = web.model.enums.filter(function (e) { return e.name === state.type; })[0].values;
    const values = step.form ? _formValues(step.form, web, null, '') : [];
    if (values.every(function (v) { return v && v.value !== null; })) {
      test.step = {
        url: _addressFrom(web, step), form: step.form ? step.form.name : '', values: values,
        before: names.filter(function (v) { return v.name === start; })[0].label, after: names.filter(function (v) { return v.name === step.to; })[0].label,
        again: step.from.indexOf(step.to) < 0,
      };
    }
  }
  return test;
}
