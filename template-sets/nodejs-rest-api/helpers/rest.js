// REST routes of a service, from the HTTP annotations of its methods (@get, @post, @put, @patch, @delete) and
// their shape (generatedBody, returnKind: helpers/model.js). Methods without an HTTP annotation get no route.

function _restBase(service) {
  const rest = service.options.rest;
  if (!rest || rest === true) return '';
  return typeof rest === 'object' ? String(rest.path || '') : String(rest);
}

/**
 * One route per method with an HTTP annotation:
 * `{method, kind, verb, path, idParam, idVar, body, bodyVar, status, optional, errors}`.
 * kind: search (@paginated with criteria), list (@paginated), all (a list without pages), get, create, update, delete, action, blob, primitive.
 * `path` is the Fastify path (`/api/payments/:paymentId/void`); `idParam` the path variable of the id
 * (`paymentId`, the first `{...}` of the path) when the method has one; `body` the OpenAPI schema of the body.
 */
function _restRoutes(service, options) {
  const basePath = options.data.root.basePath || '';
  const aggregate = service.aggregates[0];
  const routes = [];
  Object.values(service.methods).forEach(function (method) {
    const http = helpers.zdl.httpOption(method);
    if (!http) return;
    const verb = String(http.httpMethod).toLowerCase();
    const suffix = http.httpOptions && http.httpOptions.path ? String(http.httpOptions.path) : '';
    const variable = /\{([^}]+)\}/.exec(suffix);
    const role = generatedBody(method, service, options.data.root.zdl);
    const returns = returnKind(method, service);
    let kind;
    if (role === 'list') kind = !helpers.zdl.isMethodPaginated(method) ? 'all' : method.parameter ? 'search' : 'list';
    else if (returns === 'blob') kind = 'blob';
    else if (returns === 'primitive') kind = 'primitive';
    else if (role === 'other') return;
    else kind = role;
    const body = kind === 'search' || kind === 'list' ? '' : method.parameter || '';
    const declared = http.httpOptions && http.httpOptions.status ? parseInt(String(http.httpOptions.status), 10) : NaN;
    let status = !isNaN(declared) ? declared : returns === 'none' ? 204 : verb === 'post' ? 201 : 200;
    if (kind === 'search' && isNaN(declared)) status = 200;
    const idParam = !method.paramId ? '' : variable ? variable[1] : 'id';
    routes.push({
      method: method.name,
      kind: kind,
      verb: verb,
      path: (basePath + _restBase(service) + suffix).replace(/\{([^}]+)\}/g, ':$1'),
      idParam: idParam,
      idVar: idParam === 'id' ? 'id' : idParam + ': id', // to read it from the path
      body: body,
      bodyVar: body ? helpers.naming.asInstanceName(body) + 'Body' : '',
      bodyIsAggregate: body === aggregate,
      status: status,
      optional: !!method.returnTypeIsOptional,
      returnsAggregate: returns === 'aggregate',
      errors: commandErrors(method).length > 0,
    });
  });
  return routes;
}

/** The REST API of a service: its `routes`, and `paginated` when some are a list by pages. */
function restApi(service, options) {
  const routes = _restRoutes(service, options);
  return { routes: routes, paginated: hasRouteKind(routes, 'list') || hasRouteKind(routes, 'search') };
}

/** Path variables of the ids of the routes, once each (one params schema per name). */
function restIdParams(routes) {
  const names = [];
  Array.from(routes).forEach(function (route) {
    if (route.idParam && names.indexOf(route.idParam) < 0) names.push(route.idParam);
  });
  return names;
}

/** Request body schemas of the routes, once each: `[{schema, var}]`. */
function restBodies(routes) {
  const seen = {};
  const result = [];
  Array.from(routes).forEach(function (route) {
    if (route.body && !seen[route.body]) {
      seen[route.body] = true;
      result.push({ schema: route.body, var: route.bodyVar });
    }
  });
  return result;
}

/** True if a route has the kind. */
function hasRouteKind(routes, kind) {
  return Array.from(routes).some(function (route) { return route.kind === kind; });
}

/** True if a route reads a body of the aggregate schema (to<Aggregate>Write). */
function hasAggregateBody(routes) {
  return Array.from(routes).some(function (route) { return route.bodyIsAggregate; });
}

/** Inputs read as bodies by the routes (to<Input>). */
function restInputs(routes) {
  return restBodies(routes).filter(function (body) { return !Array.from(routes).some(function (r) { return r.body === body.schema && r.bodyIsAggregate; }); })
    .map(function (body) { return body.schema; });
}

/** True if a route sends the aggregate as its response (to<Aggregate>Dto). */
function sendsAggregate(routes) {
  return Array.from(routes).some(function (route) {
    return route.returnsAggregate && ['all', 'get', 'create', 'update', 'action'].indexOf(route.kind) >= 0;
  });
}
