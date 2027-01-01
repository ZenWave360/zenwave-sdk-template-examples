// Only for the section module-blood: the ZDL is one module of an application, and does not own `main`.
// It writes `zdlSpace` of model.js again, so every other helper and template is the same for a module and for a project of one ZDL.

const _MODULE_NAMES = ['decimal', 'pg', 'public', 'information_schema'];

/** The name of a module: the last part of its `basePackage`. Whoever listens to it reads the same one. */
function moduleName(zdl) {
  const base = zdl.config && zdl.config.basePackage;
  if (!base) refuse('config', 'a module needs a basePackage: its last part is the name of the module');
  const name = snakeName(base.split('.').pop());
  if (!/^[a-z][a-z0-9_]*$/.test(name)) refuse('basePackage ' + base, name + ' is not valid as the name of a module');
  if (/^pg_/.test(name) || isReservedName(name) || _MODULE_NAMES.indexOf(name) >= 0) refuse('basePackage ' + base, name + ' is reserved, so it cannot be the name of a module');
  return name;
}

function zdlSpace(zdl) {
  const name = moduleName(zdl);
  return { module: name, namespace: 'app.' + name, folder: name + '/', schema: sqlName(name) + '.', testing: 'app.testing.' + name, testDatabase: name + '_' };
}

/** What the module gives to the application: the names of its bundles, and what it serves, if it serves something. */
function moduleModel(zdl) {
  const space = zdlSpace(zdl);
  valuesOf(zdl.apis).filter(function (a) { return a.type === 'zdl'; }).forEach(function (api) {
    const other = referencedZdl(api.name, 'apis', zdl);
    if (moduleName(other) === space.module) refuse('apis.' + api.name, 'it has the same name as this module, ' + space.module + ': change the last part of one basePackage');
    refuseSamePages(zdl, other, moduleName(other));
  });
  const all = project(zdl);
  const listens = domain(zdl).listeners.length > 0;
  return {
    name: space.module, namespace: space.namespace, provides: all.backend.join(', '), repositories: all.repositories.join(', '), listens: listens,
    serves: all.mounts.length > 0, mounts: all.mounts, rest: all.rest, pages: all.pages,
    http: all.mounts.map(function (m) { return m.service + '.Live'; }).join(', '),
  };
}

/** The pages of two modules cannot be under the same path. The contract of the other module is not visible from here. */
function refuseSamePages(zdl, other, name) {
  helpers.ui.services(zdl).forEach(function (mine) {
    helpers.ui.services(other).forEach(function (theirs) {
      const a = mine.options.ui + '/';
      const b = theirs.options.ui + '/';
      if (a.indexOf(b) === 0 || b.indexOf(a) === 0) refuse(mine.name + ' @ui', mine.options.ui + ' and ' + theirs.options.ui + ', of ' + theirs.name + ' in the module ' + name + ', have the same path');
    });
  });
}

/** Whether the module publishes or listens: then the application needs the bus. */
function usesEvents(zdl) { return hasEvents(zdl) || domain(zdl).listeners.length > 0; }

function moduleNamespace(zdl) { return zdlSpace(zdl).namespace; }
function testingNamespace(zdl) { return zdlSpace(zdl).testing; }
