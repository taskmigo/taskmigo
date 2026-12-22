/** Groups the SQL of backend requests by route, so repeated and per-item queries show up without reading traces. */

const request = /^http (get|post|put|patch|delete) /;
const statementOf = (span) => span.attributes["jdbc.query[0]"];

const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];

/** One entry per route, the one with most queries first. `traceId` picks the execution of the worst request. */
export function queryReport(spans, traceId) {
  const children = new Map();
  for (const span of spans) {
    const key = `${span.traceId}/${span.parentSpanId}`;
    children.set(key, [...(children.get(key) ?? []), span]);
  }
  const queriesUnder = (root) => {
    const found = [];
    const pending = [root];
    while (pending.length > 0) {
      const span = pending.pop();
      if (statementOf(span) !== undefined) found.push(span);
      pending.push(...(children.get(`${span.traceId}/${span.spanId}`) ?? []));
    }
    return found;
  };

  const routes = new Map();
  for (const span of spans) {
    if (!request.test(span.name) || (traceId && span.traceId !== traceId)) continue;
    const entry = routes.get(span.name) ?? [];
    entry.push({ span, queries: queriesUnder(span) });
    routes.set(span.name, entry);
  }

  return [...routes]
    .map(([route, requests]) => {
      const worst = requests.reduce((a, b) => (b.queries.length > a.queries.length ? b : a));
      return {
        route,
        requests: requests.length,
        medianQueries: median(requests.map((item) => item.queries.length)),
        maxQueries: worst.queries.length,
        traceId: worst.span.traceId,
        spanId: worst.span.spanId,
        repeated: repeated(worst.queries),
      };
    })
    .sort((a, b) => b.maxQueries - a.maxQueries);
}

function repeated(queries) {
  const groups = new Map();
  for (const span of queries) {
    const statement = statementOf(span);
    const group = groups.get(statement) ?? { count: 0, statement, origins: new Set() };
    group.count += 1;
    if (span.attributes["code.stacktrace"]) group.origins.add(span.attributes["code.stacktrace"]);
    groups.set(statement, group);
  }
  return [...groups.values()]
    .filter((group) => group.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map(({ count, statement, origins }) => ({ count, statement, origins: [...origins].slice(0, 3) }));
}
