import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

import packageJson from "../../package.json" with { type: "json" };

export default defineConfig({
  base: "/login/",
  plugins: [react(), tailwindcss()],
  build: {
    manifest: true,
    target: packageJson.browserslist.map((browser) => browser.replaceAll(" >= ", "")),
  },
});
