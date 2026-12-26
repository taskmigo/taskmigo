import type { Locator, Page } from "@playwright/test";
import { expect, test } from "#/sdk";

type Sample = { elapsed: number; active: boolean; theme: string };
type Measurement = {
  baseline: number[];
  frames: Sample[];
  viewport: { width: number; height: number };
  activePaintTransitions: string[];
};

type MeasurementWindow = Window & { themeMeasurement?: Promise<Measurement> };

async function measure(page: Page, button: Locator): Promise<Measurement> {
  await button.evaluate((element) => {
    const target = window as MeasurementWindow;
    target.themeMeasurement = new Promise((resolve) => {
      const baseline: number[] = [];
      const frames: Sample[] = [];
      let previous = 0;
      let clicked = 0;
      let started = false;
      let measuredPaintTransitions = false;
      const activePaintTransitions: string[] = [];

      element.addEventListener(
        "click",
        () => {
          started = true;
          clicked = performance.now();
          performance.mark("appearance-transition-click");
        },
        { once: true, capture: true },
      );
      const frame = (now: number) => {
        if (!started && previous) baseline.push(now - previous);
        if (started) {
          const active = document.documentElement.hasAttribute("data-theme-transition");
          if (active && !measuredPaintTransitions) {
            activePaintTransitions.push(
              ...document
                .getAnimations({ subtree: true })
                .filter((animation): animation is CSSTransition => animation instanceof CSSTransition)
                .map((animation) => animation.transitionProperty)
                .filter((property) => /(?:color|fill|stroke|shadow)/.test(property)),
            );
            measuredPaintTransitions = true;
          }
          frames.push({
            elapsed: now - clicked,
            active,
            theme: document.documentElement.className,
          });
          if (now - clicked >= 650) {
            resolve({ baseline, frames, viewport: { width: innerWidth, height: innerHeight }, activePaintTransitions });
            return;
          }
        }
        previous = now;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  });
  // Collect baseline cadence before activating the control without sleeping on the host.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let remaining = 20;
        const next = () => {
          remaining -= 1;
          if (remaining === 0) {
            resolve();
          } else {
            requestAnimationFrame(next);
          }
        };
        requestAnimationFrame(next);
      }),
  );
  await button.click();
  return page.evaluate(() => (window as MeasurementWindow).themeMeasurement!);
}

function summarize(sample: Measurement) {
  const sorted = [...sample.baseline].sort((left, right) => left - right);
  const median = sorted[Math.floor(sorted.length / 2)];
  const active = sample.frames.filter((frame) => frame.active);
  const intervals = active.slice(1).map((frame, index) => frame.elapsed - active[index]!.elapsed);
  return {
    ...sample,
    baselineMedianMs: median,
    observedCadenceHz: median ? 1000 / median : undefined,
    activeIntervalsMs: intervals,
    intervalsOver60HzBudget: intervals.filter((interval) => interval > 1000 / 60).length,
    intervalsOver120HzBudget: intervals.filter((interval) => interval > 1000 / 120).length,
  };
}

test.describe("Appearance transition timing", () => {
  test(
    "records production frame timing when switching both appearance controls",
    { lock: "-exclusive-" },
    async ({ taskmigo }, testInfo) => {
      test.slow();
      const { page } = taskmigo;
      await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "light" });
      await taskmigo.signIn();
      await page.goto("/access/rules");
      await page.getByRole("link", { name: "Statement playground" }).click();
      await expect(page.getByRole("heading", { name: "Statement playground" })).toBeVisible();
      const path = page.getByRole("textbox", { name: "API path" });
      await path.fill("/api/v0/tickets/.*");

      const menu = page.locator("aside").getByRole("button", { name: "Account menu" });
      await menu.click();
      await page.getByRole("button", { name: "Light", exact: true }).click();
      await expect(page.locator("html")).toHaveClass(/light/);
      const chromium = page.context().browser()?.browserType().name() === "chromium";
      const session = chromium ? await page.context().newCDPSession(page) : undefined;
      const traceEvents: unknown[] = [];
      if (session) {
        session.on("Tracing.dataCollected", ({ value }) => traceEvents.push(...value));
        await session.send("Tracing.start", {
          categories:
            "devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.frame,disabled-by-default-devtools.timeline.layers,cc,viz,gpu",
          transferMode: "ReportEvents",
        });
      }

      try {
        const dark = await measure(page, page.getByRole("button", { name: "Dark", exact: true }));
        await expect(page.locator("html")).toHaveClass(/dark/);
        await expect(path).toHaveValue("/api/v0/tickets/.*");
        await menu.click();
        const light = await measure(page, page.getByRole("button", { name: "Toggle appearance" }));
        await expect(page.locator("html")).toHaveClass(/light/);
        await expect(path).toHaveValue("/api/v0/tickets/.*");

        await testInfo.attach("appearance-frame-timing.json", {
          body: JSON.stringify(
            {
              note: "rAF callback cadence is not presentation FPS or proof of display refresh rate. No 60/120 Hz claim is made.",
              browser: testInfo.project.name,
              browserVersion: page.context().browser()?.version(),
              dark: summarize(dark),
              light: summarize(light),
            },
            null,
            2,
          ),
          contentType: "application/json",
        });
        expect(dark.frames.some((frame) => frame.active)).toBe(true);
        expect(light.frames.some((frame) => frame.active)).toBe(true);
      expect(dark.activePaintTransitions).toEqual([]);
      expect(light.activePaintTransitions).toEqual([]);
      } finally {
        if (session) {
          const completed = new Promise<void>((resolve) => session.once("Tracing.tracingComplete", () => resolve()));
          await session.send("Tracing.end");
          await completed;
          await testInfo.attach("appearance-chromium-trace.json", {
            body: JSON.stringify({ traceEvents }),
            contentType: "application/json",
          });
          await session.detach();
        }
      }
    },
  );
});
