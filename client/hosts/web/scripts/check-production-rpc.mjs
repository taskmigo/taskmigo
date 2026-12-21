import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Inspect emitted chunks, including nested Worker assets. Positive controls
// prevent a changed output layout or an empty directory from silently passing.
const root = fileURLToPath(new URL("../.next/", import.meta.url));
const required = new Set(["runtime.disconnect", "runtime.terminated", "language.consumed"]);

const forbidden = [
  "[rpc]",
  "taskmigo.rpc",
  "bindTrace",
  "observeLanguage",
  "connectionParameters",
  "sessionParameters",
  "workerOptions",
  "workerFailure",
  "receive.response",
  "send.response",
  "send.cancel",
  "receive.cancel",
  "http.dispatch",
  "http.validation",
  "http.response",
  "WORKER_FAILURE",
  '"off","error","lifecycle","message","verbose"',
];

const leaks = [];
for (const directory of ["static", "server"]) {
  for (const file of readdirSync(path.join(root, directory), { recursive: true })) {
    if (!file.endsWith(".js")) {
      continue;
    }

    const code = readFileSync(path.join(root, directory, file), "utf8");
    const contains = (marker) => code.includes(marker);

    for (const marker of required) {
      if (directory === "static" && contains(marker)) {
        required.delete(marker);
      }
    }
    for (const marker of forbidden) {
      if (contains(marker)) {
        leaks.push(path.join(directory, file) + " contains " + marker);
      }
    }
  }
}
if (required.size > 0 || leaks.length > 0) {
  throw new Error(
    ["Production RPC bundle check failed", ...required.values().map((key) => "Missing " + key), ...leaks].join("\n"),
  );
}
