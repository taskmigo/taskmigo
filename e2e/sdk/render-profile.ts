import { readFileSync, writeFileSync } from "node:fs";

import type { BrowserContext, Page, TestInfo } from "@playwright/test";

const MAXIMUM_COMMITS = 300;

export interface RenderProfileCapture {
  scanEvents: unknown[];
  truncated: boolean;
  pages: PageTiming[];
}

export interface PageTiming {
  url: string;
  domContentLoadedMs?: number;
  loadMs?: number;
  longTaskMs: number;
  longTasks: number;
}

/** Opt-in system-wide capture. Returns undefined unless RENDER_PROFILE_SCAN_BUNDLE or RENDER_PROFILE_TIMING is set. */
export function renderProfileEnabled(): boolean {
  return Boolean(process.env["RENDER_PROFILE_SCAN_BUNDLE"] || process.env["RENDER_PROFILE_TIMING"]);
}

export async function startRenderProfile(context: BrowserContext) {
  const bundle = process.env["RENDER_PROFILE_SCAN_BUNDLE"];
  const scanEvents: unknown[] = [];
  let truncated = false;
  if (bundle) {
    // Only the synthetic loopback origin installs the scan hook; deployed E2E stays uninstrumented.
    await context.exposeFunction("__taskmigoScanSink", (raw: string) => {
      if (scanEvents.length >= MAXIMUM_COMMITS) {
        truncated = true;
        return;
      }
      scanEvents.push(JSON.parse(raw));
    });
    await context.addInitScript({ content: readFileSync(bundle, "utf8") });
  }
  await context.addInitScript(() => {
    let longTaskMs = 0;
    let longTasks = 0;
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          longTaskMs += entry.duration;
          longTasks += 1;
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {
      // Long task timing is not supported by every engine.
    }
    Object.defineProperty(window, "__taskmigoLongTasks", { value: () => ({ longTaskMs, longTasks }) });
  });
  return {
    async finish(pages: Page[], testInfo: TestInfo) {
      const timings: PageTiming[] = [];
      for (const page of pages) {
        if (page.isClosed()) continue;
        const timing = await page
          .evaluate(() => {
            const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
            const tasks = (
              window as unknown as { __taskmigoLongTasks?: () => { longTaskMs: number; longTasks: number } }
            ).__taskmigoLongTasks?.();
            return {
              url: location.pathname,
              domContentLoadedMs: navigation?.domContentLoadedEventEnd,
              loadMs: navigation?.loadEventEnd,
              longTaskMs: tasks?.longTaskMs ?? 0,
              longTasks: tasks?.longTasks ?? 0,
            };
          })
          .catch(() => undefined);
        if (timing) timings.push(timing as PageTiming);
      }
      const capture: RenderProfileCapture = { scanEvents, truncated, pages: timings };
      const path = testInfo.outputPath("render-profile.json");
      writeFileSync(
        path,
        JSON.stringify({ title: testInfo.titlePath.join(" › "), project: testInfo.project.name, ...capture }),
      );
      await testInfo.attach("render-profile.json", { path, contentType: "application/json" });
    },
  };
}
