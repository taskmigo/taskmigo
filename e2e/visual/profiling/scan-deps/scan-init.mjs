import { instrument } from "react-scan/lite";

if (location.origin === "http://127.0.0.1:4173" && window.top === window) {
  const rendererEvents = [];
  let events = null;
  const handle = instrument({
    includeFiberTree: true,
    recordChangeDescriptions: true,
    includeFiberIdentity: true,
    includeFiberSource: true,
    onEvent(event) {
      if (event.kind === "renderer-injected" || event.kind === "profiling-hooks-status") rendererEvents.push(event);
      // Whole-test capture: forward commits out of the page so they survive navigations.
      if (typeof window.__taskmigoScanSink === "function" && event.kind === "commit") {
        window.__taskmigoScanSink(JSON.stringify(event));
      }
      if (events && event.kind === "commit") {
        if (events.length < 300) events.push(event);
        else if (events.length === 300) events.push({ kind: "capture-overflow" });
      }
    },
  });
  window.__taskmigoScan = {
    begin() {
      if (!handle.isActive()) throw new Error("React Scan instrumentation is inactive");
      events = [...rendererEvents];
    },
    end() {
      if (!events) throw new Error("React Scan capture was not started");
      const result = events;
      events = null;
      return result;
    },
  };
}
