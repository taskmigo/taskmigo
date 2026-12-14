import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    reporters: process.env["GITHUB_ACTIONS"] === "true" ? ["agent", "github-actions"] : ["agent"],
    include: [
      "packages/ui/src/**/*.browser.test.tsx",
      "packages/kernel/src/communication.test.ts",
      "packages/sdk-react/src/**/*.browser.test.tsx",
      "hosts/web/src/internal/**/*.browser.test.tsx",
    ],
    setupFiles: ["./test/browser-setup.ts"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      viewport: { width: 1024, height: 768 },
      instances: [
        { browser: "chromium", name: "chromium-fine" },
        { browser: "firefox", name: "firefox-fine" },
        { browser: "webkit", name: "webkit-fine" },
        {
          browser: "chromium",
          name: "chromium-touch",
          provider: playwright({ contextOptions: { hasTouch: true, isMobile: true } }),
        },
      ],
    },
  },
});
