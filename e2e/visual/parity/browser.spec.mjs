import assert from "node:assert/strict";

import { expect, test } from "@playwright/test";

assert(
  process.env.VISUAL_COMPARISON_BASELINES && process.env.VISUAL_COMPARISON_OUTPUT,
  "Disposable parity paths are required",
);

const prefix = "screens/parity/desktop-light-";

if (process.env.VISUAL_PARITY_UNSTABLE === "1") {
  test("unstable screenshot", async ({ page }) => {
    await page.setContent('<canvas width="64" height="64" style="position:fixed;inset:0"></canvas>');
    await page.evaluate(() => {
      const context = document.querySelector("canvas").getContext("2d");
      let frame = 0;
      function draw() {
        frame++;
        for (let bit = 0; bit < 16; bit++) {
          context.fillStyle = frame & (1 << bit) ? "black" : "white";
          context.fillRect((bit % 4) * 16, Math.floor(bit / 4) * 16, 16, 16);
        }
        requestAnimationFrame(draw);
      }
      draw();
    });
    await expect(page).toHaveScreenshot((prefix + "unstable.webp").split("/"), { timeout: 3000 });
  });
} else {
  for (const name of ["match", "pixel", "dimensions", "missing"]) {
    const key = prefix + name + ".webp";
    test(key, async ({ page }) => {
      await page.setContent('<body style="margin:0;background:white"></body>');
      await expect(page).toHaveScreenshot(key.split("/"));
    });
  }
}
