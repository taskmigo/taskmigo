import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { renderHtml, summarizeMeasures, summarizeScan } from "./render-report.mjs";
import { renderViewerHtml } from "./render-viewer.mjs";

const mode = process.env.RENDER_PROFILE_MODE ?? "diagnostic";
const diagnostic = mode === "diagnostic";
const scan = mode === "scan";
const bundle = (name) =>
  fileURLToPath(new URL(`../../visual-results/render-profile-bundle/${name}.js`, import.meta.url));

test.beforeEach(async ({ context }) => {
  if (scan) await context.addInitScript({ path: bundle("scan") });
});

async function signIn(page) {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Username").fill("preview");
  await page.getByLabel("Password").fill("preview");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
}

async function settle(page) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function collect(page, action) {
  if (diagnostic) {
    await page.evaluate(() => {
      const entries = [];
      const consume = (records) => {
        for (const entry of records) {
          const { track, trackGroup } = entry.detail?.devtools ?? {};
          const isComponentTrack = [track, trackGroup].some(
            (label) => typeof label === "string" && label.startsWith("Components"),
          );
          if (isComponentTrack) {
            entries.push({ name: entry.name, track, trackGroup, durationMs: entry.duration });
          }
        }
      };
      const observer = new PerformanceObserver((list) => consume(list.getEntries()));
      observer.observe({ type: "measure" });
      window.__taskmigoRenderProfile = () => {
        consume(observer.takeRecords());
        observer.disconnect();
        return entries;
      };
    });
  }
  if (scan) await page.evaluate(() => window.__taskmigoScan.begin());
  const start = performance.now();
  await action();
  await settle(page);
  const elapsedMs = performance.now() - start;
  const entries = diagnostic ? await page.evaluate(() => window.__taskmigoRenderProfile()) : null;
  const scanEvents = scan ? await page.evaluate(() => window.__taskmigoScan.end()) : null;
  return {
    elapsedMs,
    componentTracks: entries === null ? null : summarizeMeasures(entries),
    ...(scanEvents === null ? {} : { scanEvents, scanSummary: summarizeScan(scanEvents) }),
  };
}

async function profileFlow({ page, context, browser }, testInfo, run) {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  const steps = [];
  let trace;
  const traceEvents = [];
  if (diagnostic) {
    trace = await context.newCDPSession(page);
    trace.on("Tracing.dataCollected", ({ value }) => traceEvents.push(...value));
    await trace.send("Tracing.start", {
      categories: "devtools.timeline,blink.user_timing",
      transferMode: "ReportEvents",
    });
  }
  let success = false;
  try {
    await run(steps);
    if (scan) {
      for (const step of steps) {
        expect(step.scanSummary.commits, `No React Scan commits for ${step.name}`).toBeGreaterThan(0);
        expect(step.scanSummary.components.length, `No fiber evidence for ${step.name}`).toBeGreaterThan(0);
        expect(step.scanSummary.truncated, `Truncated fiber capture for ${step.name}`).toBe(false);
      }
    }
    if (diagnostic) {
      for (const step of steps) {
        expect(step.componentTracks.length, `No component track data for ${step.name}`).toBeGreaterThan(0);
      }
    }
    success = true;
  } finally {
    if (trace) {
      const completed = new Promise((resolve) => trace.once("Tracing.tracingComplete", resolve));
      await trace.send("Tracing.end");
      await completed;
      await trace.detach();
      await writeFile(testInfo.outputPath("chrome-trace.json"), JSON.stringify({ traceEvents }));
    }
    const report = {
      schemaVersion: 2,
      scenario: testInfo.title,
      success,
      harness: process.env.RENDER_PROFILE_HARNESS ?? null,
      mode,
      revision: process.env.RENDER_PROFILE_REVISION ?? null,
      browser: browser.version(),
      viewport: page.viewportSize(),
      repeat: testInfo.repeatEachIndex,
      steps,
    };
    await writeFile(testInfo.outputPath("render-profile.json"), JSON.stringify(report, null, 2) + "\n");
    await writeFile(testInfo.outputPath("render-profile.html"), renderHtml(report));
    if (scan) await writeFile(testInfo.outputPath("render-viewer.html"), renderViewerHtml(report));
  }
}

test("Ticket creation form: type selection and description editing", async ({ page, context, browser }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": testInfo.testId });
  await signIn(page);
  await page.goto("/work/tickets/new");
  await expect(page.getByRole("heading", { name: "Create ticket", exact: true })).toBeVisible();
  const type = page.getByLabel("Ticket type");
  const submit = page.getByRole("button", { name: "Create ticket" });
  await expect(submit).toBeDisabled();
  await page.evaluate(() => document.fonts.ready);
  await settle(page);

  await profileFlow({ page, context, browser }, testInfo, async (steps) => {
    steps.push({
      name: "Select ticket type",
      ...(await collect(page, async () => {
        await type.click();
        await page.getByRole("option", { name: "Bug", exact: true }).click();
        await expect(submit).toBeEnabled();
      })),
    });
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const description = page.getByLabel("Description", { exact: true });
    await description.fill("warmup");
    await description.fill("");
    await settle(page);
    const text = "Profile ticket edits";
    steps.push({
      name: "Type description (20 characters)",
      ...(await collect(page, async () => {
        await description.pressSequentially(text);
        await expect(page.locator('input[name="field:description"]')).toHaveValue(text);
      })),
    });
  });
});

test("Ticket list: search, filter, sort and open detail", async ({ page, context, browser }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": testInfo.testId });
  await signIn(page);
  await page.getByRole("link", { name: "Browse tickets" }).click();
  await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
  const filter = page.getByRole("button", { name: /^Filter(?: \(\d+\))?$/ });
  const search = page.getByLabel("Search by title");
  const applyFilters = page.getByRole("button", { name: "Apply filters" });
  const type = page.getByRole("combobox", { name: "Ticket type" });
  await profileFlow({ page, context, browser }, testInfo, async (steps) => {
    steps.push({
      name: "Search to empty state",
      ...(await collect(page, async () => {
        await filter.click();
        await search.fill("not-found-fixture");
        await applyFilters.click();
        await expect(page.getByRole("heading", { name: "No tickets found" })).toBeVisible();
      })),
    });
    steps.push({
      name: "Clear search",
      ...(await collect(page, async () => {
        await filter.click();
        await search.fill("");
        await applyFilters.click();
        await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
      })),
    });
    steps.push({
      name: "Filter ticket type",
      ...(await collect(page, async () => {
        await filter.click();
        await type.click();
        await page.getByRole("option", { name: "Bug", exact: true }).click();
        await expect(type.locator('[data-slot="select-value"]')).toHaveText("Bug");
        await applyFilters.click();
        await expect(page.getByRole("button", { name: /^Filter \(\d+\)$/ })).toBeVisible();
      })),
    });
    steps.push({
      name: "Sort tickets",
      ...(await collect(page, async () => {
        await page.getByRole("button", { name: "Sort", exact: true }).click();
        await page.getByLabel("Sort field 1").click();
        await page.getByRole("option", { name: "title · STRING", exact: true }).click();
        await page.getByRole("button", { name: "Apply sorting" }).click();
        await expect(page.getByRole("button", { name: "Apply sorting" })).toBeHidden();
      })),
    });
    steps.push({
      name: "Navigate to ticket detail",
      ...(await collect(page, async () => {
        await page
          .getByRole("link", { name: /^Login error message is difficult to understand/ })
          .filter({ visible: true })
          .click();
        await expect(
          page.getByRole("heading", { name: "Login error message is difficult to understand" }),
        ).toBeVisible();
      })),
    });
  });
});

test("Edit ticket: description and custom field", async ({ page, context, browser }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-edit:" + testInfo.testId });
  await signIn(page);
  await page.goto("/work/tickets/00000000-0000-4000-8000-000000000300");
  await expect(page.getByRole("heading", { name: "Login error message is difficult to understand" })).toBeVisible();
  await profileFlow({ page, context, browser }, testInfo, async (steps) => {
    steps.push({
      name: "Enter edit mode",
      ...(await collect(page, async () => {
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
      })),
    });
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const description = page.getByLabel("Description", { exact: true });
    await description.fill("warmup");
    await description.fill("");
    await settle(page);
    steps.push({
      name: "Edit description",
      ...(await collect(page, async () => {
        await description.pressSequentially("Profile ticket edits");
        await expect(description).toHaveValue("Profile ticket edits");
      })),
    });
    const severity = page.getByLabel("Legacy severity");
    steps.push({
      name: "Change custom field",
      ...(await collect(page, async () => {
        await severity.click();
        await page.getByRole("option", { name: "high", exact: true }).click();
        await expect(severity.locator('[data-slot="select-value"]')).toHaveText("high");
      })),
    });
    steps.push({
      name: "Cancel edit",
      ...(await collect(page, async () => {
        await page.getByRole("button", { name: "Cancel" }).click();
        await expect(
          page.getByRole("heading", { name: "Login error message is difficult to understand" }),
        ).toBeVisible();
      })),
    });
  });
});

test("React Scan Lite distinguishes changed props from stable parent-driven updates", async ({ page }, testInfo) => {
  test.skip(!scan, "React Scan control only");
  const url = "http://127.0.0.1:4173/__render-profile-control";
  await page.route(url, (route) => route.fulfill({ contentType: "text/html", body: '<main id="root"></main>' }));
  await page.goto(url);
  await page.addScriptTag({ path: bundle("control") });
  await expect(page.getByRole("button", { name: "Update" })).toBeVisible();
  await settle(page);
  const step = await collect(page, async () => {
    await page.getByRole("button", { name: "Update" }).click();
    await expect(page.getByText("Changed: 1", { exact: true })).toBeVisible();
  });
  await writeFile(testInfo.outputPath("scan-control.json"), JSON.stringify(step, null, 2) + "\n");
  const summary = step.scanSummary;
  expect(summary.commits).toBeGreaterThan(0);
  expect(summary.truncated).toBe(false);
  expect(summary.components.find((item) => item.name === "ChangingChild")?.changedProps).toContain("value");
  expect(summary.components.find((item) => item.name === "StableChild")?.parentOnly).toBeGreaterThan(0);
  // A bailed-out memo fiber can report one 0.1 ms timer tick; a real render would cost the 2 ms of control work.
  expect(summary.components.find((item) => item.name === "StableChild")?.parentOnlyDurationMs).toBeGreaterThanOrEqual(
    2,
  );
  expect(summary.components.find((item) => item.name === "MemoChild")?.parentOnlyDurationMs ?? 0).toBeLessThan(1);
  const memoFibers = step.scanEvents
    .filter((event) => event.kind === "commit")
    .flatMap((event) => event.tree)
    .filter((fiber) => fiber.name === "MemoChild");
  expect(memoFibers.length).toBeGreaterThan(0);
  expect(memoFibers.every((fiber) => fiber.actualDuration < 1)).toBe(true);
});
