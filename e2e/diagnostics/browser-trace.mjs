/** Turns the RPC lifecycle records of the CI client build into spans of the current test execution. */

const prefix = "[rpc] {";
export const maxRpcRecords = 20_000;

export function parseRpcRecord(text) {
  if (!text.startsWith(prefix)) return undefined;
  try {
    const record = JSON.parse(text.slice(prefix.length - 1));
    const valid =
      /^[0-9a-f]{32}$/.test(record.traceId) && /^[0-9a-f]{16}$/.test(record.spanId) && Number.isFinite(record.time);
    return valid ? record : undefined;
  } catch {
    return undefined;
  }
}

function lifecycleName(realm, session) {
  if (realm === "Language") return "Language worker session";
  if (realm === "Kernel") return session ? "Kernel language session" : "Kernel connection";
  return "SDK connection";
}

/**
 * Groups records by span. A call is a span in the SDK (Main) and a child span in the Kernel; every other
 * record is an event on the connection or session it belongs to. Nothing waits for a terminal record, so a
 * hung call or a killed Worker stays visible as `rpc.complete=false`.
 */
export function rpcSpans(records, testSpanId) {
  const groups = Map.groupBy(records, (record) => record.spanId);
  return [...groups.values()].map((group) => {
    group.sort((a, b) => a.time - b.time);
    const [first] = group;
    const last = group.at(-1);
    const call = first.kind === "request" && first.realm !== "Language" && !first.session && first.parentSpanId;
    const failed = group.find((record) => record.outcome !== "ok");
    const complete = group.some((record) =>
      call
        ? ["settled", "receive.response", "send.response", "send.cancel"].includes(record.phase)
        : record.phase === "close",
    );
    return {
      traceId: first.traceId,
      spanId: first.spanId,
      parentSpanId: first.parentSpanId ?? testSpanId,
      name: call ? `rpc ${first.realm} ${first.method ?? "unknown"}` : lifecycleName(first.realm, first.session),
      start: first.time,
      duration: last.time - first.time,
      error: failed ? `${failed.phase}: ${failed.outcome}` : undefined,
      attributes: {
        "rpc.system": "jsonrpc",
        "rpc.realm": first.realm,
        "rpc.connection": first.connection,
        "rpc.session": first.session,
        "rpc.method": call ? first.method : undefined,
        "rpc.request_id": call ? String(first.id) : undefined,
        "rpc.lifecycle": call ? undefined : true,
        "rpc.outcome": failed?.outcome ?? "ok",
        "rpc.complete": complete,
      },
      events: group.map((record) => ({
        name: record.phase,
        time: record.time,
        attributes: {
          "rpc.method": call ? undefined : record.method,
          "rpc.request_id": call || record.id === undefined ? undefined : String(record.id),
          "rpc.outcome": record.outcome,
          "error.type": record.cause,
          "code.location": record.location,
        },
      })),
    };
  });
}
