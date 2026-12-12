import { fileURLToPath } from "node:url";

const local = (path) => fileURLToPath(new URL(path, import.meta.url));

export default ({ mode }) => {
  const control = mode === "scan-control";
  return {
    define: { "process.env.NODE_ENV": JSON.stringify("development") },
    resolve: {
      alias: {
        react: local("../../../client/node_modules/react"),
        "react-dom": local("../../../client/node_modules/react-dom"),
      },
    },
    build: {
      outDir: local("../../visual-results/render-profile-bundle"),
      emptyOutDir: false,
      minify: false,
      lib: {
        entry: local(control ? "./scan-control.mjs" : "./scan-deps/scan-init.mjs"),
        name: control ? "TaskmigoScanControl" : "TaskmigoScan",
        formats: ["iife"],
        fileName: () => (control ? "control.js" : "scan.js"),
      },
    },
  };
};
