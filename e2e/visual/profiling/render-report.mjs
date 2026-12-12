export function summarizeMeasures(entries) {
  const byName = new Map();
  for (const entry of entries) {
    if (!Number.isFinite(entry.durationMs) || entry.durationMs < 0) {
      throw new Error("Invalid component track duration");
    }
    const name = entry.name.replace(/^\u200b/, "");
    const summary = byName.get(name) ?? { name, count: 0, inclusiveDurationMs: 0 };
    summary.count += 1;
    summary.inclusiveDurationMs += entry.durationMs;
    byName.set(name, summary);
  }
  return [...byName.values()].sort(
    (a, b) => b.inclusiveDurationMs - a.inclusiveDurationMs || a.name.localeCompare(b.name),
  );
}

export function summarizeScan(events) {
  const byName = new Map();
  let commits = 0;
  let truncated = false;
  const profilingHooks = [];
  for (const event of events) {
    if (event.kind === "capture-overflow") truncated = true;
    if (event.kind === "profiling-hooks-status") {
      profilingHooks.push({ reactVersion: event.reactVersion, available: event.available, reason: event.reason });
    }
    if (event.kind === "commit") {
      commits++;
      if (!Array.isArray(event.tree)) throw new Error("React Scan commit has no fiber tree");
      if (event.tree.length >= 5000) truncated = true;
      for (const fiber of event.tree) {
        const change = fiber.changeDescription;
        if (change && !change.isFirstMount && fiber.actualDuration > 0) {
          const item = byName.get(fiber.name) ?? {
            name: fiber.name,
            observations: 0,
            inclusiveDurationMs: 0,
            parentOnly: 0,
            parentOnlyDurationMs: 0,
            ownerNames: [],
            changedProps: [],
            changedHooks: [],
            stateChanges: 0,
            contextChanges: 0,
          };
          item.observations++;
          item.inclusiveDurationMs += fiber.actualDuration;
          if (fiber.ownerName && !item.ownerNames.includes(fiber.ownerName)) item.ownerNames.push(fiber.ownerName);
          item.changedProps = [...new Set([...item.changedProps, ...(change.props ?? [])])].sort();
          item.changedHooks = [...new Set([...item.changedHooks, ...change.hooks])].sort((a, b) => a - b);
          if (change.state) item.stateChanges++;
          if (change.context) item.contextChanges++;
          if (change.parent && change.props?.length === 0 && !change.state && !change.context && !change.hooks.length) {
            item.parentOnly++;
            item.parentOnlyDurationMs += fiber.actualDuration;
          }
          byName.set(fiber.name, item);
        }
      }
    }
  }
  return {
    commits,
    truncated,
    profilingHooks,
    components: [...byName.values()].sort((a, b) => b.parentOnly - a.parentOnly || a.name.localeCompare(b.name)),
  };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderHtml(report) {
  const sections = report.steps
    .map((step) => {
      if (step.scanSummary) {
        const scan = step.scanSummary;
        const rows = scan.components
          .map(
            (item) =>
              `<tr><td>${escapeHtml(item.name)}</td><td>${item.observations}</td><td>${item.inclusiveDurationMs.toFixed(2)}</td><td>${item.parentOnly}</td><td>${item.parentOnlyDurationMs.toFixed(2)}</td><td>${escapeHtml(item.ownerNames.join(", "))}</td><td>${escapeHtml(item.changedProps.join(", "))}</td><td>${escapeHtml(item.changedHooks.join(", "))}</td><td>${item.contextChanges}</td></tr>`,
          )
          .join("");
        const hooks = scan.profilingHooks
          .map(
            (item) =>
              `${item.reactVersion ?? "unknown"}: ${item.available ? "available" : (item.reason ?? "unavailable")}`,
          )
          .join("; ");
        return `<section><h2>${escapeHtml(step.name)}</h2><p>Profiling hooks: ${escapeHtml(hooks || "not reported")}</p><p>Action and assertion: ${step.elapsedMs.toFixed(2)} ms; commits: ${scan.commits}; truncated: ${scan.truncated}</p><table><thead><tr><th>Component</th><th>Fiber observations</th><th>Inclusive ms</th><th>Parent-only candidates</th><th>Candidate inclusive ms</th><th>Owners</th><th>Props changed</th><th>Hooks changed</th><th>Context changes</th></tr></thead><tbody>${rows}</tbody></table><p>Parent-only candidates are heuristic observations, not confirmed wasted renders. Inclusive fiber duration can reflect descendant work; a positive duration does not establish that the component itself rendered.</p></section>`;
      }
      const tracks = step.componentTracks;
      const body = tracks
        ?.map(
          (entry) =>
            `<tr><td>${escapeHtml(entry.name)}</td><td>${entry.count}</td><td>${entry.inclusiveDurationMs.toFixed(2)}</td></tr>`,
        )
        .join("");
      return `<section><h2>${escapeHtml(step.name)}</h2><p>Action and assertion: ${step.elapsedMs.toFixed(2)} ms</p>${
        tracks === null
          ? "<p>Component instrumentation disabled.</p>"
          : tracks.length === 0
            ? "<p>No component track evidence; capture is invalid.</p>"
            : `<table><thead><tr><th>Component track label</th><th>Entries</th><th>Inclusive ms</th></tr></thead><tbody>${body}</tbody></table>`
      }</section>`;
    })
    .join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Client render profile</title>
<style>body{font:16px system-ui;margin:2rem;max-width:70rem}table{border-collapse:collapse;width:100%}th,td{text-align:left;border-bottom:1px solid #aaa;padding:.4rem}section{margin-block:2rem}</style>
<h1>Client render profile</h1><p>Mode: ${escapeHtml(report.mode)}; revision: ${escapeHtml(report.revision ?? "unknown")}; browser: ${escapeHtml(report.browser)}</p>
<p>Component track durations include descendants and may overlap. Entries are not proven unnecessary renders. Action timings include automation and assertion overhead, not interaction-to-next-paint.</p>${sections}</html>\n`;
}
