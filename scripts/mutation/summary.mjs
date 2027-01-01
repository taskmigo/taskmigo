import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";

// One vocabulary for both tools. Only `survived` and `noCoverage` say that a test is missing or weak.
const statuses = {
  Killed: "killed",
  KILLED: "killed",
  Survived: "survived",
  SURVIVED: "survived",
  NoCoverage: "noCoverage",
  NO_COVERAGE: "noCoverage",
  Timeout: "timeout",
  TIMED_OUT: "timeout",
  CompileError: "invalid",
  RuntimeError: "invalid",
  NON_VIABLE: "invalid",
  MEMORY_ERROR: "invalid",
  RUN_ERROR: "invalid",
  Ignored: "ignored",
};

export const counted = ["killed", "survived", "noCoverage", "timeout", "invalid", "ignored"];

const xmlText = (block, name) =>
  (block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, "u"))?.[1] ?? "")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");

const status = (name) => {
  const known = statuses[name];
  if (!known) throw new Error(`Unknown mutant status: ${name}`);
  return known;
};

export function readStryker(text) {
  return Object.entries(JSON.parse(text).files).flatMap(([file, { mutants }]) =>
    mutants.map((mutant) => ({
      file: `client/${file}`,
      line: mutant.location.start.line,
      change: `${mutant.mutatorName}: ${mutant.replacement ?? ""}`,
      status: status(mutant.status),
    })),
  );
}

export function readPit(text, module) {
  return [...text.matchAll(/<mutation\s[^>]*status=['"]([A-Z_]+)['"][^>]*>([\s\S]*?)<\/mutation>/gu)].map(
    ([, name, block]) => ({
      file: `server/${module}/src/main/java/${xmlText(block, "mutatedClass").replace(/\$.*$/u, "").replaceAll(".", "/")}.java`,
      line: Number(xmlText(block, "lineNumber")),
      change: xmlText(block, "description"),
      status: status(name),
    }),
  );
}

/** Every mutation report that the two tools left in the checkout, as `{ module, mutants }`. */
export function readReports(root) {
  const reports = [];
  const stryker = join(root, "client/build/mutation/mutation.json");
  if (existsSync(stryker)) reports.push({ module: "client", mutants: readStryker(readFileSync(stryker, "utf8")) });
  for (const path of globSync("modules/**/build/reports/pitest/mutations.xml", { cwd: join(root, "server") }).sort()) {
    const module = path.replaceAll("\\", "/").replace(/\/build\/reports\/pitest\/mutations\.xml$/u, "");
    reports.push({
      module: `server/${module}`,
      mutants: readPit(readFileSync(join(root, "server", path), "utf8"), module),
    });
  }
  return reports;
}

export function tally(mutants) {
  const totals = Object.fromEntries(counted.map((name) => [name, 0]));
  for (const mutant of mutants) totals[mutant.status] += 1;
  const detected = totals.killed + totals.timeout;
  const valid = detected + totals.survived + totals.noCoverage;
  return { ...totals, score: valid ? Math.round((detected / valid) * 1000) / 10 : null };
}

const cell = (value) => value.replaceAll(/\s+/gu, " ").replaceAll("|", "\\|").replaceAll("`", "'").slice(0, 100);

export function summarize(reports, { limit = 30 } = {}) {
  const lines = [
    "## Mutation testing",
    "",
    "| Module | Score | Killed | Survived | No coverage | Timeout | Invalid | Ignored |",
    "| --- | --: | --: | --: | --: | --: | --: | --: |",
  ];
  for (const { module, mutants } of reports) {
    const totals = tally(mutants);
    lines.push(`| ${module} | ${totals.score ?? "none"} | ${counted.map((name) => totals[name]).join(" | ")} |`);
  }
  for (const { module, mutants } of reports) {
    const open = mutants.filter((mutant) => mutant.status === "survived" || mutant.status === "noCoverage");
    if (!open.length) continue;
    lines.push("", `### ${module}: ${open.length} mutants that no test detected`, "");
    for (const mutant of open.slice(0, limit)) {
      lines.push(`- \`${mutant.file}:${mutant.line}\` ${mutant.status}: \`${cell(mutant.change)}\``);
    }
    if (open.length > limit) lines.push(`- ${open.length - limit} more are in the HTML report.`);
  }
  return `${lines.join("\n")}\n`;
}
