// Only for the section application-blood: the ZDL names the modules of an application, and has nothing else.
// The SDK gives the ZDL of each module as it is written, without its contract. So this file reads only names and options,
// and what a module serves comes from its own `module.blood`.

function _space(zdl) { return { module: 'app', namespace: 'app', folder: '', schema: '', testing: 'app.testing', testDatabase: '' }; }

/** `orders/../payments/x.zdl` is `payments/x.zdl`. */
function _path(uri) {
  const parts = [];
  String(uri).replace(/\\/g, '/').split('/').forEach(function (p) {
    if (p === '..' && parts.length && parts[parts.length - 1] !== '..') parts.pop();
    else if (p && p !== '.') parts.push(p);
  });
  return parts.join('/');
}

function _uiServices(zdl) { return _values(zdl.services).filter(function (s) { return s.options && typeof s.options.ui === 'string'; }); }

/** The modules, in the order of application.zdl. */
function _modules(zdl) {
  ['entities', 'enums', 'inputs', 'outputs', 'events', 'services'].forEach(function (kind) {
    const first = _keys(kind === 'enums' && zdl.enums && zdl.enums.enums ? zdl.enums.enums : zdl[kind])[0];
    if (first) _refuse('application', 'it only names its modules, and it declares ' + first + ': move it to the ZDL of a module');
  });
  const modules = _values(zdl.apis).map(function (api) {
    if (api.type !== 'zdl') _refuse('apis.' + api.name, 'the application only names the ZDL of its modules: `zdl client Orders "orders/zenwave-model.zdl"`');
    const model = _referenced(api.name, 'apis', zdl);
    const name = _moduleName(model);
    return { api: api.name, uri: _path(api.uri), model: model, name: name, namespace: 'app.' + name };
  });
  if (!modules.length) _refuse('application', 'it has no modules: name them in `apis`, like `zdl client Orders "orders/zenwave-model.zdl"`');
  modules.forEach(function (m, k) {
    modules.slice(0, k).forEach(function (other) {
      if (other.name === m.name) _refuse('apis.' + m.api, 'it has the same name as ' + other.api + ', ' + m.name + ': change the last part of one basePackage');
      _samePages(m.model, other.model, other.name);
    });
    // a module that another one listens to, and that is not here, would never publish
    _values(m.model.apis).filter(function (a) { return a.type === 'zdl' && a.uri; }).forEach(function (a) {
      const uri = _path(m.uri.replace(/[^\/]*$/, '') + a.uri);
      if (!modules.some(function (o) { return o.uri === uri; })) _refuse('apis.' + m.api, 'the module ' + m.name + ' names ' + uri + ', which is not a module of this application: add it to `apis`');
    });
  });
  return modules;
}

/** What `main`, `migrations` and `apis` need: the names of the modules, and which ones serve something. */
function application(zdl) {
  const modules = _modules(zdl).map(function (m) {
    const rest = _values(m.model.apis).some(function (a) { return a.type === 'openapi' && a.role === 'provider'; });
    return { name: m.name, fn: _ident(m.name), namespace: m.namespace, serves: rest || _uiServices(m.model).length > 0 };
  });
  const serving = modules.filter(function (m) { return m.serves; });
  if (!serving.length) _refuse('application', 'no module serves anything: declare an openapi(provider) document in the `apis` of one, or add @ui("/path") to a service');
  const site = webSite(zdl);
  return { modules: modules, serving: serving, pages: !!site, home: site ? site.home : '' };
}

/** For the layout: the links to the pages of every module. */
function webSite(zdl) {
  const pages = _modules(zdl).reduce(function (all, m) {
    return all.concat(_uiServices(m.model).map(function (s) { return { path: s.options.ui, title: _sentence(m.model.entities[s.aggregates[0]].classNamePlural) }; }));
  }, []);
  return pages.length ? { pages: pages, home: pages[0].path } : null;
}
