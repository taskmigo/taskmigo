import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import browserslistToEsbuild from "browserslist-to-esbuild";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/login/",
  plugins: [react(), tailwindcss()],
  build: {
    manifest: true,
    target: browserslistToEsbuild(undefined, { path: import.meta.dirname }),
  },
});
