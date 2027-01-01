// Only for the section application-blood: the ZDL names the modules of an application, and has nothing else.
// The SDK gives the ZDL of each module as it is written, without its contract. So this file reads only names and options,
// and what a module serves comes from its own `module.blood`.

function zdlSpace(zdl) { return { module: 'app', namespace: 'app', folder: '', schema: '', testing: 'app.testing', testDatabase: '' }; }

/** `orders/../payments/x.zdl` is `payments/x.zdl`. */
function _path(uri) {
  const parts = [];
  String(uri).replace(/\\/g, '/').split('/').forEach(function (p) {
    if (p === '..' && parts.length && parts[parts.length - 1] !== '..') parts.pop();
    else if (p && p !== '.') parts.push(p);
  });
  return parts.join('/');
}

/** The modules, in the order of application.zdl. */
function _modules(zdl) {
  ['entities', 'enums', 'inputs', 'outputs', 'events', 'services'].forEach(function (kind) {
    const first = keysOf(kind === 'enums' && zdl.enums && zdl.enums.enums ? zdl.enums.enums : zdl[kind])[0];
    if (first) refuse('application', 'it only names its modules, and it declares ' + first + ': move it to the ZDL of a module');
  });
  const modules = valuesOf(zdl.apis).map(function (api) {
    if (api.type !== 'zdl') refuse('apis.' + api.name, 'the application only names the ZDL of its modules: `zdl client Orders "orders/zenwave-model.zdl"`');
    const model = referencedZdl(api.name, 'apis', zdl);
    const name = moduleName(model);
    return { api: api.name, uri: _path(api.uri), model: model, name: name, namespace: 'app.' + name };
  });
  if (!modules.length) refuse('application', 'it has no modules: name them in `apis`, like `zdl client Orders "orders/zenwave-model.zdl"`');
  modules.forEach(function (m, k) {
    modules.slice(0, k).forEach(function (other) {
      if (other.name === m.name) refuse('apis.' + m.api, 'it has the same name as ' + other.api + ', ' + m.name + ': change the last part of one basePackage');
      refuseSamePages(m.model, other.model, other.name);
    });
    // a module that another one listens to, and that is not here, would never publish
    valuesOf(m.model.apis).filter(function (a) { return a.type === 'zdl' && a.uri; }).forEach(function (a) {
      const uri = _path(m.uri.replace(/[^\/]*$/, '') + a.uri);
      if (!modules.some(function (o) { return o.uri === uri; })) refuse('apis.' + m.api, 'the module ' + m.name + ' names ' + uri + ', which is not a module of this application: add it to `apis`');
    });
  });
  return modules;
}

/** What `main`, `migrations` and `apis` need: the names of the modules, and which ones serve something. */
function application(zdl) {
  const modules = _modules(zdl).map(function (m) {
    const rest = valuesOf(m.model.apis).some(function (a) { return a.type === 'openapi' && a.role === 'provider'; });
    return { name: m.name, fn: bloodIdent(m.name), namespace: m.namespace, serves: rest || helpers.ui.services(m.model).length > 0 };
  });
  const serving = modules.filter(function (m) { return m.serves; });
  if (!serving.length) refuse('application', 'no module serves anything: declare an openapi(provider) document in the `apis` of one, or add @ui("/path") to a service');
  const site = webSite(zdl);
  return { modules: modules, serving: serving, pages: !!site, home: site ? site.home : '' };
}

/** For the layout: the links to the pages of every module. */
function webSite(zdl) {
  const menu = _modules(zdl).flatMap(function (m) { return uiMenu(m.model); });
  return menu.length ? { menu: menu, home: menu[0].path } : null;
}
