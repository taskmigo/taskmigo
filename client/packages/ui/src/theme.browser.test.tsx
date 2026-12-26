import { afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";

const root = document.documentElement;
const meta = { requirement: ["WORKSPACE-UI-0002"], issue: ["taskmigo/taskmigo#711"] };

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

test("elements change their colors at once while a theme change fades", { meta }, () => {
  const item = element();
  expect(getComputedStyle(item).transitionDuration).toBe("1s");

  root.dataset["themeTransition"] = "";
  expect(getComputedStyle(item).transitionDuration).toBe("0s");

  delete root.dataset["themeTransition"];
  expect(getComputedStyle(item).transitionDuration).toBe("1s");
});

test.skipIf(typeof document.startViewTransition !== "function")(
  "a theme change fades the old page out over the new one",
  { meta },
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

test.skipIf(typeof document.startViewTransition !== "function")(
  "halfway through a theme change the page is halfway between the old and the new color",
  { meta },
  async () => {
    const box = document.createElement("div");

    box.style.cssText = "position:fixed;inset:0;background:rgb(200,200,200)";
    document.body.append(box);

    const pause = document.createElement("style");

    pause.id = "fade-pause";

    pause.textContent = `::view-transition-group(root), ::view-transition-old(root), ::view-transition-new(root) {
      animation-duration: 10s !important; animation-delay: -5s !important;
      animation-timing-function: linear !important; animation-play-state: paused !important; }`;

    document.head.append(pause);
    root.dataset["themeTransition"] = "";

    const transition = document.startViewTransition(() => {
      box.style.background = "rgb(100,100,100)";
    });

    await transition.ready;

    const gray = await paintedGray(box);

    transition.skipTransition();

    expect(gray).toBeGreaterThan(140);
    expect(gray).toBeLessThan(160);
  },
);
