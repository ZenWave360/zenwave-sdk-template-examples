// Example data from the model: what the tests type and expect (tests/model.json, app.test.contract), and what the mock
// of the API answers (mock/overlay.json). It reads the code of each service, contractPlans.

const _TEXTS = [ // by the name of the field
  [/email/i, ['ada@example.com', 'alan@example.com', 'grace@example.com', 'barbara@example.com']],
  [/card/i, ['4111111111111111', '5500000000000004', '4000000000000002', '5105105105105100']],
  [/street|address/i, ['12 St James Square', '78 High Street', '5 Navy Yard', '32 Vassar Street']],
  [/city/i, ['London', 'Hampton', 'Arlington', 'Cambridge']],
  [/country/i, ['UK', 'UK', 'US', 'US']],
  [/phone/i, ['+34600000001', '+34600000002', '+34600000003', '+34600000004']],
  [/url|link|web/i, ['https://example.com/1', 'https://example.com/2', 'https://example.com/3', 'https://example.com/4']],
  [/name/i, ['Ada Lovelace', 'Alan Turing', 'Grace Hopper', 'Barbara Liskov']],
];
const _SHAPES = ['ABC-123', 'ABC123', 'abc', 'ABC', 'AB', 'A1', '1', '12', '123', '1234', '12345', '12345678', '12345678A'];
const _TOTAL = 53; // rows that the mock says it has: three pages

function _fits(text, member) {
  const limits = contractLimits(member);
  if (limits.maxlength !== undefined && text.length > limits.maxlength) return false;
  if (limits.minlength !== undefined && text.length < limits.minlength) return false;
  return !limits.pattern || new RegExp(limits.pattern).test(text);
}

function _sampleText(member, n) {
  const key = member.name.toUpperCase() + '-' + n;
  if (member.isKey && _fits(key, member)) return key;
  const known = _TEXTS.filter(function (t) { return t[0].test(member.name); })[0];
  const text = known ? known[1][(n - 1) % 4] : helpers.naming.humanize(member.name) + ' ' + n;
  if (_fits(text, member)) return text;
  const limits = contractLimits(member);
  let longer = text;
  while (longer.length < (limits.minlength || 0)) longer += ' and more words';
  const found = [text.slice(0, limits.maxlength || text.length), longer.slice(0, limits.minlength || 0)].concat(_SHAPES)
    .filter(function (t) { return t !== '' && _fits(t, member); })[0];
  if (!found) throw new Error('no example text for ' + member.name + ' with the pattern ' + member.pattern + ': add one to _SHAPES of helpers/samples.js');
  return found;
}

function _sampleNumber(member, n) {
  const limits = contractLimits(member);
  const value = (limits.min !== undefined ? limits.min : 1) + n - 1;
  return limits.max !== undefined && value > limits.max ? limits.max : value;
}

function _sampleValue(member, n, zdl) {
  if (member.name === 'id') return member.isNumber ? n : 'id-' + n;
  if (member.name === 'version' && member.technical) return 3;
  if (member.isEnum) {
    const names = contractEnumNames(member.type, zdl);
    return names[(n - 1) % names.length];
  }
  if (member.isBoolean) return n % 2 === 1;
  if (member.isNumber) return _sampleNumber(member, n);
  const day = '2027-01-1' + (n % 10);
  if (member.type === 'LocalDate' || member.control === 'date') return day;
  if (member.type === 'LocalTime') return '10:00:00';
  if (member.type === 'LocalDateTime') return day + 'T10:00:00';
  if (/^(Instant|ZonedDateTime|OffsetDateTime)$/.test(member.type)) return day + 'T10:00:00Z';
  return _sampleText(member, n);
}

// The record number n of a type, as the API answers it. `state` is the value of the field of @lifecycle.
function _sample(typeName, n, zdl, lifecycle, state, owners) {
  const record = {};
  const all = (owners || []).concat(typeName); // an optional object that contains itself is left out
  contractMembers(typeName, zdl).forEach(function (m) {
    if (m.nested) {
      if (!m.isArray) {
        if (all.indexOf(m.nested) < 0) record[m.name] = _sample(m.nested, n, zdl, null, null, all);
        return;
      }
      const count = Math.min(Math.max(contractSize(m).min, n % 2 + 1), contractSize(m).max);
      record[m.name] = [];
      for (let i = 0; i < count; i++) record[m.name].push(_sample(m.nested, n + i, zdl, null, null, all));
      return;
    }
    record[m.name] = m.isArray ? [_sampleValue(Object.assign({}, m, { validations: {}, pattern: null }), n, zdl)] : _sampleValue(m, n, zdl); // the limits of a list are of its size
  });
  if (lifecycle && record[lifecycle.field] !== undefined) record[lifecycle.field] = state || lifecycle.initial;
  return record;
}

function _samplesOf(p, zdl) {
  const row = p.list ? p.list.row : p.entity;
  const rows = [1, 2, 3, 4].map(function (n) { return _sample(row, n, zdl, row === p.entity ? p.lifecycle : null); });
  const names = p.lifecycle ? [p.lifecycle.initial].concat(p.lifecycle.values.filter(function (v) { return v !== p.lifecycle.initial; })) : ['one'];
  return { rows: rows, states: names.map(function (state) { return { name: state, value: _sample(p.entity, 1, zdl, p.lifecycle, state) }; }) };
}

function _allows(command, state) {
  return command.states.length === 0 || command.states.map(String).indexOf(state) >= 0;
}

// --- The mock

function _mockPage(rows, total) {
  return { number: 0, numberOfElements: rows.length, size: 25, totalElements: total, totalPages: Math.ceil(total / 25), content: rows };
}

function _mockResponses(op, examples, errors, zdl) {
  const problem = { '$ref': '#/components/responses/Problem' };
  const responses = { '400': problem, '404': problem, '409': problem, '500': problem };
  if (examples) responses[op.status] = { content: { 'application/json': { examples: examples } } };
  errors.forEach(function (e) {
    if (!responses[e.status] || responses[e.status] === problem) {
      responses[e.status] = { description: 'Refused', content: { 'application/problem+json': { examples: {} } } };
    }
    const value = { status: Number(e.status), title: e.name, detail: e.label + ' (from the mock)', error: e.name };
    if (e.output) value.data = _sample(e.name, 1, zdl);
    responses[e.status].content['application/problem+json'].examples[e.name] = { value: value };
  });
  return responses;
}

// What the mock needs and the OpenAPI does not have, for scripts/mock-spec.mjs: examples, errors, and no sign-in.
/** mock/overlay.json */
function testsMock(zdl) {
  const paths = {};
  const add = function (op, examples, errors) {
    paths[op.path] = paths[op.path] || {};
    paths[op.path][op.verb.toLowerCase()] = { responses: _mockResponses(op, examples, errors, zdl) };
  };
  contractPlans(zdl).forEach(function (p) {
    const samples = _samplesOf(p, zdl);
    const states = {};
    samples.states.forEach(function (s) { states[s.name] = { value: s.value }; });
    if (p.list) {
      const plain = p.list.isArray;
      add(p.list, { page: { value: plain ? samples.rows : _mockPage(samples.rows, _TOTAL) }, empty: { value: plain ? [] : _mockPage([], 0) } }, []);
    }
    if (p.detail) add({ verb: p.detail.verb, path: p.detail.path, status: '200' }, states, []);
    p.commands.forEach(function (c) {
      const answer = !c.returnsRecord ? null : c.returnsEntity ? states : { one: { value: _sample(c.returns, 1, zdl) } };
      add(c, answer, c.errors);
    });
  });
  const problem = {
    description: 'Error',
    content: { 'application/problem+json': {
      schema: { type: 'object', properties: { status: { type: 'integer' }, title: { type: 'string' } } },
      example: { status: 500, title: 'Answer requested from the mock' },
    } },
  };
  return JSON.stringify({ security: [], paths: paths, components: { responses: { Problem: problem } } }, null, 2);
}

// --- tests/model.json

// `alone`: nothing else of its optional object is filled in, so it can be empty
function _controlTest(f, zdl, alone) {
  const value = _sampleValue(f.member, 1, zdl);
  const limits = contractLimits(f.member);
  if (alone) delete limits.required;
  return {
    name: f.name, path: f.path, prefilled: f.prefilled, kebab: f.kebab, label: f.label, kind: f.isSelect ? 'select' : f.isCheckbox ? 'checkbox' : f.isNumber ? 'number' : 'text', required: f.required, typed: f.typed, limits: limits,
    value: f.isCheckbox ? value : String(value),
  };
}

function _formTest(f, zdl) {
  const controls = function (fields) { return fields.map(function (m) { return _controlTest(m, zdl, m.isAlone); }); };
  return {
    validator: 'validate' + f.name, isEntity: !!f.entity, fixed: f.fixed.map(function (m) { return { name: m.name, value: m.value }; }), fields: controls(f.fields),
    rows: f.rows.map(function (r) { return { name: r.name, path: r.path, isValue: r.isValue, prefilled: r.prefilled, kebab: r.kebab, label: r.label, min: r.min, max: r.max, fields: controls(r.fields) }; }),
  };
}

function _titleText(title, record) {
  return String(title.field === 'id' || record[title.field] === undefined ? '#' + record.id : record[title.field]);
}

// the URL after a command that goes to a path, or null
function _landsAt(after, params, record) {
  return after.lands !== 'path' ? null
    : Array.from(after.parts).map(function (part) { return part.text ? String(part.text) : encodeURIComponent(part.from === 'result' ? record[part.param] : params[part.param]); }).join('');
}

function _serviceTest(p, zdl) {
  const samples = _samplesOf(p, zdl);
  // the values of the URLs of a record: the variables of @ui, and its key
  const paramsOf = function (record) {
    const params = {};
    p.ids.base.forEach(function (b) { params[b.name] = b.name + '-1'; });
    p.ids.key.forEach(function (k) { params[k.name] = String(record[k.name] === undefined ? k.isText ? k.name + '-1' : 1 : record[k.name]); });
    return params;
  };
  const params = paramsOf(samples.states[0].value);
  const pathOf = function (operation, values) { // the one of the API
    const used = operation.apiArgs.split(', ');
    let next = 0;
    return operation.path.replace(/\{[^}]+\}/g, function () { return encodeURIComponent(values[used[next++]]); });
  };
  const version = samples.states[0].value.version; // an edit has to send it back
  const route = function (name) {
    const found = p.routes.filter(function (r) { return r.name === name; })[0];
    return found ? found.path.replace(/^"([^"]*)".*$/, '$1').replace(/:(\w+): \w+/g, function (v, n) { return encodeURIComponent(params[n]); }) : null;
  };
  const list = !p.list ? null : {
    method: p.list.method, route: route(p.listRoute), verb: p.list.verb, path: pathOf(p.list, params), paged: p.list.isPaged, sizeParam: p.list.sizeParam,
    inBody: p.list.inBody, links: p.list.links, titleKebab: p.list.nameKebab, total: p.list.isArray ? samples.rows.length : _TOTAL,
    titles: samples.rows.map(function (r) { return _titleText(p.list.name, r); }), keys: samples.rows.map(function (r, i) { return p.list.hasKey ? p.ids.key.map(function (k) { return String(r[k.name]); }).join('/') : String(i); }),
    criteria: p.list.criteria.map(function (c) {
      const value = _sampleValue(c.member, 1, zdl);
      return { name: c.name, kebab: c.kebab, isSelect: c.isSelect, value: String(value), sent: value };
    }),
    remove: p.list.remove ? p.list.remove.method : null, removePath: p.list.remove ? pathOf(p.list.remove, paramsOf(samples.rows[1])) : null,
  };
  const get = !p.detail ? null : {
    method: p.detail.method, route: route(p.detailRoute), path: pathOf(p.detail, params), title: _titleText(p.detail.title, samples.states[0].value),
    states: samples.states.map(function (s) { return s.name; }),
  };
  const commands = p.commands.map(function (c) {
    const page = p.formPages.filter(function (o) { return o.c.method === c.method; })[0];
    return {
      method: c.method, id: c.id, opener: page ? c.id : p.file + '.detail.' + c.action, asks: !!c.confirm, role: c.role, label: c.label, title: c.title,
      verb: c.verb, path: pathOf(c, params), status: Number(c.status), states: samples.states.map(function (s) { return s.name; }).filter(function (s) { return _allows(c, s); }),
      lands: c.after.lands, landsAt: _landsAt(c.after, params, samples.states[0].value), route: page ? route(c.method) : null, form: page ? c.kebab : null,
      titleId: page ? page.f.titleId : null, model: page ? _formTest(page.f, zdl) : null,
      errors: c.errors.map(function (e) { return { name: e.name, label: e.label, status: Number(e.status), commits: e.commits, hasData: !!e.detailText }; }),
    };
  });
  return {
    entity: p.entity, kebab: p.file, label: p.label, labelMany: p.labelMany, version: version === undefined ? null : version, isOnHome: p.ids.base.length === 0, homeId: 'home.' + p.file,
    list: list, get: get, commands: commands,
  };
}

// what tests/*.test.mjs need to know about the model
/** tests/model.json */
function testsModel(zdl) {
  return JSON.stringify({ services: contractPlans(zdl).map(function (p) { return _serviceTest(p, zdl); }) }, null, 2);
}

// --- app.test.contract

// Contract sees every member of a record, null when it is absent
function _asContract(typeName, record, zdl) {
  const out = {};
  contractMembers(typeName, zdl).forEach(function (m) {
    const value = record[m.name];
    if (value === undefined) out[m.name] = m.isArray ? [] : null;
    else if (!m.nested) out[m.name] = value;
    else out[m.name] = m.isArray ? value.map(function (v) { return _asContract(m.nested, v, zdl); }) : _asContract(m.nested, value, zdl);
  });
  return out;
}

// what the function of a command answers in app.ts; `error` is the one that refuses it, or null
function _replyOf(c, value, error, zdl) {
  if (!c.hasErrors) return JSON.stringify(value);
  const reply = { error: error ? error.name : '', detail: error ? 'Refused by the test' : '', value: error ? null : value };
  c.errors.filter(function (e) { return e.output; }).forEach(function (e) {
    reply[e.one] = error && e.name === error.name ? _asContract(e.name, _sample(e.name, 1, zdl), zdl) : null;
  });
  return JSON.stringify(reply);
}

function _count(from, to) {
  const numbers = [];
  for (let n = from; n < to; n++) numbers.push(n);
  return numbers;
}

// The rows of a form in a test. It opens with `min` rows, and the test makes one when there is none.
function _rowsTest(r) {
  const first = Math.max(r.min, 1);
  const typed = r.fields.filter(function (f) { return f.typed; });
  return {
    kebab: r.kebab, min: r.min, max: r.max, adds: _count(r.min, first), field: typed[0], typed: typed, keys: _count(0, first),
    required: r.fields.filter(function (f) { return f.required; }),
    small: r.max <= 10 && r.max > first, toMax: r.max <= 10 ? _count(first, r.max) : [], last: r.max - 1,
    moves: typed.length > 0 && r.max > first && r.min <= 1, second: first,
  };
}

/** app.test.contract: the data of its tests, for each service. */
function testsOf(zdl) {
  return contractPlans(zdl).map(function (p) {
    const samples = _samplesOf(p, zdl);
    const m = _serviceTest(p, zdl);
    const entity = function (state) { return JSON.stringify(_asContract(p.entity, state.value, zdl)); };
    const page = function (rows, total) {
      return JSON.stringify({ content: rows, number: 0, size: 25, totalElements: total, totalPages: Math.ceil(total / 25) });
    };
    const onDetail = m.commands.filter(function (c) { return c.role !== 'create'; });
    return {
      p: p, m: m, one: entity(samples.states[0]), title: m.get ? contractString(m.get.title) : '', rowKey: m.list ? m.list.keys[0] : '', rowTitle: m.list ? contractString(m.list.titles[0]) : '',
      page: p.list ? page(samples.rows.map(function (r) { return _asContract(p.list.row, r, zdl); }), _TOTAL) : '',
      empty: page([], 0), total: _TOTAL, pages: Math.ceil(_TOTAL / 25),
      states: onDetail.length === 0 ? [] : samples.states.map(function (s) {
        return { name: s.name, json: entity(s), buttons: onDetail.map(function (c) {
          return { id: c.opener, has: c.states.indexOf(s.name) >= 0 ? 'has' : 'missing' };
        }) };
      }),
      commands: p.commands.map(function (c, i) {
        const model = m.commands[i].model;
        const state = samples.states.filter(function (s) { return _allows(c, s.name); })[0] || samples.states[0];
        const value = !c.returnsRecord ? true
          : c.returnsEntity ? _asContract(p.entity, state.value, zdl) : _asContract(c.returns, _sample(c.returns, 1, zdl), zdl);
        // an edit starts with the values of the record: the test fills in only the others
        const isNew = function (f) { return !c.isUpdate || !f.prefilled; };
        const fields = model ? model.fields : [];
        return {
          c: c, m: m.commands[i], state: entity(state), answer: _replyOf(c, value, null, zdl),
          refusals: c.errors.map(function (e) { return { name: e.name, label: e.label, json: _replyOf(c, value, e, zdl) }; }),
          rows: model ? model.rows.filter(isNew).map(_rowsTest) : [],
          typed: fields.filter(function (f) { return f.typed && isNew(f); }), required: fields.filter(function (f) { return f.required; }),
          startsEmpty: !!model && !c.isUpdate,
        };
      }),
    };
  });
}
