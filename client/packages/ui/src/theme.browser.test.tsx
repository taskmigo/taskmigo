import { afterEach, expect, test } from "vitest";
import { page, server } from "vitest/browser";
import { Browsers, Features } from "../../../test/tags";

const root = document.documentElement;
const meta = { requirement: ["WORKSPACE-UI-0002"] };

afterEach(() => {
  delete root.dataset["themeTransition"];
  document.body.replaceChildren();
  document.querySelector("#fade-pause")?.remove();
});

function element() {
  const item = document.createElement("div");
  document.body.append(item);
  item.style.transition = "background-color 1s";

  return item;
}

test(
  "elements change their colors at once while a theme change fades",
  {
    tags: [Features.General, Features.UiKit, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0094:mtNu353V"] },
  },
  () => {
    const item = element();
    expect(getComputedStyle(item).transitionDuration).toBe("1s");

    root.dataset["themeTransition"] = "";
    expect(getComputedStyle(item).transitionDuration).toBe("0s");

    delete root.dataset["themeTransition"];
    expect(getComputedStyle(item).transitionDuration).toBe("1s");
  },
);

test.skipIf(typeof document.startViewTransition !== "function")(
  "a theme change fades the old page out over the new one",
  { tags: [Features.General, Features.UiKit, Browsers.Fine], meta },
  async () => {
    root.dataset["themeTransition"] = "";

    const transition = document.startViewTransition(() => {
      element();
    });

    await transition.ready;

    const faded = document
      .getAnimations()
      .map((animation) => (animation.effect as KeyframeEffect | null)?.pseudoElement ?? "")
      .filter((pseudo) => /^::view-transition-(?:old|new)\(root\)$/.test(pseudo));

    transition.skipTransition();

    expect(new Set(faded)).toEqual(new Set(["::view-transition-old(root)"]));
  },
);

/**
 * Chromium sometimes draws either fade without its old picture while another page of the same browser is busy (about 1 in
 * 200 comparisons, none with one page), so the colors of one attempt can be wrong. A wrong style fails every attempt.
 */
const brokenCaptures = server.browser === "chromium" ? 3 : 0;

/** Color of the middle of a full-viewport box, as the browser composites it. */
async function paintedGray(box: Element) {
  const data = await page.elementLocator(box).screenshot({ base64: true, save: false });
  const response = await fetch(`data:image/png;base64,${data}`);
  const image = await createImageBitmap(await response.blob());
  const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
  context.drawImage(image, 0, 0);
  const middle = context.getImageData(Math.floor(image.width / 2), Math.floor(image.height / 2), 1, 1);

  return middle.data[0]!;
}

/** Changes the color of a full-viewport box and holds the fade halfway. */
async function holdHalfway(asTheme: boolean) {
  const box = document.createElement("div");

  box.style.cssText = "position:fixed;inset:0;background:rgb(200,200,200)";
  document.body.replaceChildren(box);

  const pause = document.createElement("style");

  pause.id = "fade-pause";

  pause.textContent = `::view-transition-group(root), ::view-transition-old(root), ::view-transition-new(root) {
    animation-duration: 10s !important; animation-delay: -5s !important;
    animation-timing-function: linear !important; animation-play-state: paused !important; }`;

  document.head.append(pause);

  if (asTheme) {
    root.dataset["themeTransition"] = "";
  }

  const transition = document.startViewTransition(() => {
    box.style.background = "rgb(100,100,100)";
  });

  await transition.ready;

  async function end() {
    transition.skipTransition();
    await transition.finished;
    delete root.dataset["themeTransition"];
    pause.remove();
  }

  return { box, end };
}

function layer(name: "old" | "new") {
  const style = getComputedStyle(root, `::view-transition-${name}(root)`);

  return { opacity: style.opacity, blend: style.mixBlendMode, above: style.zIndex };
}

test.skipIf(typeof document.startViewTransition !== "function")(
  "halfway through a theme change the old picture is half faded over the whole new one",
  {
    tags: [Features.General, Features.UiKit, Browsers.Fine],
    retry: brokenCaptures,
    meta: { ...meta, testcase: ["WORKSPACE-TC-0093:WGwRbTgW"] },
  },
  async () => {
    const own = await holdHalfway(false);
    const ownGray = await paintedGray(own.box);

    await own.end();

    const fade = await holdHalfway(true);
    const layers = { old: layer("old"), new: layer("new") };
    const gray = await paintedGray(fade.box);

    await fade.end();

    // WebKit 17.4 reports no style for the layers, and Firefox leaves the transition out of screenshots.
    // Every engine must show the fade in at least one of these two ways.
    const reportsLayers = layers.old.opacity !== "";
    const capturesFade = ownGray > 140 && ownGray < 160;

    expect(reportsLayers || capturesFade).toBe(true);
    expect(Math.abs(gray - ownGray)).toBeLessThanOrEqual(2);

    if (reportsLayers) {
      expect(layers).toEqual({
        old: { opacity: "0.5", blend: "normal", above: "1" },
        new: { opacity: "1", blend: "normal", above: "auto" },
      });
    }
  },
);

// Firefox leaves the transition out of screenshots, so only the other engines compare real colors here.
test.skipIf(typeof document.startViewTransition !== "function")(
  "a theme change paints the colors of the browser's own cross-fade",
  {
    tags: [Features.General, Features.UiKit, Browsers.Fine],
    retry: brokenCaptures,
    meta: { ...meta, testcase: ["WORKSPACE-TC-0093:WGwRbTgW"] },
  },
  async () => {
    const own = await holdHalfway(false);
    const expected = await paintedGray(own.box);

    await own.end();

    const theme = await holdHalfway(true);
    const painted = await paintedGray(theme.box);

    await theme.end();

    expect(Math.abs(painted - expected)).toBeLessThanOrEqual(2);
  },
);
