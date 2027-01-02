// The one place that runs the pinned OpenPencil CLI.
import { execFileSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
    stdio: ["pipe", options.stdout ?? "pipe", "pipe"],
  });
}

/**
 * The output of a command that may end with a failing status, such as `lint`. The CLI then exits without draining
 * a pipe, which cuts a long report, so it writes to a file.
 */
export function report(args) {
  const directory = mkdtempSync(join(tmpdir(), "openpencil-"));
  const file = join(directory, "output");
  const stdout = openSync(file, "w");
  try {
    openpencil(args, { stdout });
  } catch (error) {
    if (statSync(file).size === 0) throw error;
  } finally {
    closeSync(stdout);
  }
  const output = readFileSync(file, "utf8");
  rmSync(directory, { recursive: true, force: true });
  return output;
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

/** The faces that would be drawn with a substitute, as the `strict` font policy of `openpencil export` counts them. */
export function substitutedFonts(file) {
  const { issues } = json(openpencil(["fonts", file, "--json"]));
  return issues.filter((face) => face.status !== "saved-glyphs").map((face) => `${face.family} ${face.name}`);
}

/** The PNG of each node, by id. */
export function exportImages(file, ids) {
  const input = `const ids = ${JSON.stringify(ids)};\n${script("export.figma.js")}`;
  const images = json(openpencil(["eval", file, "--stdin", "--json"], { input }));
  return new Map(ids.map((id) => [id, Buffer.from(images[id], "base64")]));
}
