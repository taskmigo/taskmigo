// The one place that runs the pinned OpenPencil CLI.
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const directory = new URL("./", import.meta.url);
const bin = fileURLToPath(new URL("node_modules/@open-pencil/cli/bin/openpencil.js", directory));
const offline = new URL("offline.mjs", directory).href;
const script = (name) => readFileSync(new URL("model/" + name, directory), "utf8");

export function openpencil(args, options = {}) {
  return execFileSync(process.execPath, ["--import", offline, bin, ...args], {
    encoding: "utf8",
    input: options.input,
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"],
  });
}

// The CLI may print notices around the result, which starts and ends at column one.
function json(output) {
  const lines = output.split("\n");
  const start = lines.findIndex((line) => /^[[{]/.test(line));
  const end = lines.findLastIndex((line) => /^[\]}]/.test(line));
  if (start < 0) throw new Error("OpenPencil returned no result:\n" + output);
  return JSON.parse(lines.slice(start, Math.max(start, end) + 1).join("\n"));
}

// A document from a pull request is untrusted input. The library is far below this.
const maximumBytes = 20 * 1024 * 1024;

export function readModel(file) {
  const { size } = statSync(file);
  if (size > maximumBytes) throw new Error(`${file} is ${size} bytes, more than the ${maximumBytes} allowed`);
  return json(openpencil(["eval", file, "--stdin", "--json"], { input: script("dump.figma.js") }));
}

export function applyOperations(file, operations) {
  const input = `const operations = ${JSON.stringify(operations)};\n${script("apply.figma.js")}`;
  openpencil(["eval", file, "--stdin", "--write", "--quiet"], { input });
}
