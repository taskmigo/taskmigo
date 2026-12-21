// Component render viewer for React Scan Lite commit events.
// Reasons are observations from recorded change descriptions, not proof of waste.

export function classify(fiber) {
  const change = fiber.changeDescription;
  if (!change) return "unknown";
  if (change.isFirstMount) return "mount";
  if ((fiber.actualDuration ?? 0) === 0) return "skipped";
  if (change.props?.length) return "props";
  if (change.state) return "state";
  if (change.context) return "context";
  if (change.hooks?.length) return "hooks";
  if (change.parent) return "parent-only";
  return "unknown";
}

// Function, class, forward-ref and memo fibers; host elements and roots are not components.
const componentTags = new Set([0, 1, 11, 14, 15]);
const frameworkSource = /next_dist|react_dom|react_scan|node_modules|_pnpm/;

/** True for named components defined by the application or its UI libraries, not React/Next internals. */
export function isApplicationComponent(fiber) {
  if (fiber.name === "Anonymous" || /^[a-z]/.test(fiber.name)) return false;
  if (fiber.tag !== undefined && !componentTags.has(fiber.tag)) return false;
  // Next's server-rendered internals carry no source location in development builds.
  if (fiber.tag !== undefined && !fiber.source) return false;
  return !frameworkSource.test(fiber.source?.fileName ?? "");
}

export function componentStats(events, { applicationOnly = false } = {}) {
  const byName = new Map();
  for (const event of events) {
    if (event.kind !== "commit") continue;
    for (const fiber of event.tree) {
      if (applicationOnly && !isApplicationComponent(fiber)) continue;
      const reason = classify(fiber);
      if (reason === "mount" || reason === "skipped") continue;
      const item = byName.get(fiber.name) ?? {
        name: fiber.name,
        renders: 0,
        parentOnly: 0,
        durationMs: 0,
        reasons: {},
      };
      item.renders++;
      item.durationMs += Math.max(0, fiber.actualDuration ?? 0);
      item.reasons[reason] = (item.reasons[reason] ?? 0) + 1;
      if (reason === "parent-only") item.parentOnly++;
      byName.set(fiber.name, item);
    }
  }
  return [...byName.values()].sort(
    (a, b) => b.renders - a.renders || b.durationMs - a.durationMs || a.name.localeCompare(b.name),
  );
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function detail(fiber, reason) {
  const change = fiber.changeDescription ?? {};
  const parts = [];
  if (change.props?.length) parts.push("props: " + change.props.join(", "));
  if (change.hooks?.length) parts.push("hooks: " + change.hooks.join(", "));
  if (fiber.ownerName) parts.push("owner: " + fiber.ownerName);
  return reason === "skipped" ? "bailout (memoized or unchanged)" : parts.join(" · ");
}

function commitTree(event, index) {
  const rows = event.tree
    .map((fiber) => {
      const reason = classify(fiber);
      const duration = Math.max(0, fiber.actualDuration ?? 0).toFixed(2);
      return `<li class="${reason}" style="margin-left:${Math.min(fiber.depth ?? 0, 40) * 0.9}rem" data-name="${escapeHtml(fiber.name.toLowerCase())}"><b>${escapeHtml(fiber.name)}</b> <span class="tag">${reason}</span> <small>${duration} ms ${escapeHtml(detail(fiber, reason))}</small></li>`;
    })
    .join("");
  return `<details><summary>Commit ${index + 1}: ${event.tree.length} fibers</summary><ul class="tree">${rows}</ul></details>`;
}

export function renderViewerHtml(report) {
  const sections = report.steps
    .filter((step) => Array.isArray(step.scanEvents))
    .map((step) => {
      const commits = step.scanEvents.filter((event) => event.kind === "commit");
      const stats = componentStats(commits)
        .map(
          (item) =>
            `<tr data-name="${escapeHtml(item.name.toLowerCase())}"><td>${escapeHtml(item.name)}</td><td>${item.renders}</td><td>${item.parentOnly}</td><td>${item.durationMs.toFixed(2)}</td><td>${escapeHtml(
              Object.entries(item.reasons)
                .map(([key, value]) => `${key} ${value}`)
                .join(", "),
            )}</td></tr>`,
        )
        .join("");
      return `<section><h2>${escapeHtml(step.name)}</h2><p>${commits.length} commits. "parent-only" means the parent updated with no recorded prop, state, hook or context change: a candidate to investigate, not proof of waste.</p><table><thead><tr><th>Component</th><th>Renders</th><th>Parent-only</th><th>Inclusive ms</th><th>Reasons</th></tr></thead><tbody>${stats}</tbody></table>${commits.map(commitTree).join("")}</section>`;
    })
    .join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Render viewer</title>
<style>body{font:15px system-ui;margin:2rem;max-width:80rem}table{border-collapse:collapse;width:100%}th,td{text-align:left;border-bottom:1px solid #aaa;padding:.3rem}.tree{list-style:none;padding:0;font-family:ui-monospace,monospace;font-size:13px}.tag{padding:0 .4rem;border-radius:.3rem;background:#ddd}.parent-only .tag{background:#fbbf24}.props .tag,.state .tag,.context .tag,.hooks .tag{background:#86efac}.skipped,.mount{opacity:.6}</style>
<h1>Render viewer</h1><p>Mode: ${escapeHtml(report.mode)}; revision: ${escapeHtml(report.revision ?? "unknown")}</p>
<input id="q" placeholder="Filter component" aria-label="Filter component">${sections}
<script>q.oninput=()=>{const v=q.value.toLowerCase();document.querySelectorAll("[data-name]").forEach(e=>e.hidden=!e.dataset.name.includes(v))}</script></html>
`;
}
