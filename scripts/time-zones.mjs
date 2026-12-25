// Writes the time zone rules that the server serves, from a compiled IANA database.
//
//   node scripts/time-zones.mjs [zoneinfo directory]
//
// The directory needs zone.tab and tzdata.zi, and `zdump` must be on the PATH. Debian and Ubuntu provide both.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const source = process.argv[2] ?? "/usr/share/zoneinfo";

const target = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../server/modules/identity/src/main/resources/io/taskmigo/identity/user/time-zones.txt",
);

// Offsets after the last year keep the value of the last change.
const lastYear = 2100;

const read = (name) => readFileSync(path.join(source, name), "utf8").split("\n");
const version = /^# version (\S+)/.exec(read("tzdata.zi")[0])?.[1];
if (!version) {
  throw new Error("tzdata.zi does not name its version");
}

const current = read("zone.tab")
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => line.split("\t")[2]);

const names = ["UTC", ...new Set(current)].toSorted();
const listed = new Set(names);

/** An old name leads to a current one, sometimes through other old names. */
const links = new Map(
  read("tzdata.zi")
    .filter((line) => line.startsWith("L "))
    .map((line) => line.split(" "))
    .map(([, to, from]) => [from, to]),
);

links.set("Etc/UTC", "UTC");
links.delete("UTC");

function currentName(name) {
  let next = name;
  while (next && !listed.has(next)) {
    next = links.get(next);
  }

  return next;
}

const formerNames = Map.groupBy(
  [...links.keys()].filter((name) => !listed.has(name) && currentName(name)).toSorted(),
  currentName,
);

function seconds(offset) {
  const [, sign, hours, minutes = "0", rest = "0"] = /^([+-])(\d\d)(\d\d)?(\d\d)?$/.exec(offset);

  return (sign === "-" ? -1 : 1) * (Number(hours) * 3600 + Number(minutes) * 60 + Number(rest));
}

/** `zdump -i` prints the first offset, then the local time and offset right after each change. */
function rules(name) {
  const lines = execFileSync("zdump", ["-i", "-c", `1800,${lastYear}`, path.join(source, name)], { encoding: "utf8" })
    .split("\n")
    .filter((line) => /^[-\d]/.test(line))
    .map((line) => line.split("\t"));

  const first = seconds(lines[0][2]);
  let previous = first;
  const changes = [];
  for (const [date, time, offset] of lines.slice(1)) {
    const next = seconds(offset);
    if (next !== previous) {
      const [hour, minute = "00", second = "00"] = time.split(":");

      changes.push(`${Date.parse(`${date}T${hour}:${minute}:${second}Z`) / 1000 - next}:${next}`);
      previous = next;
    }
  }

  return [first, ...changes].join(" ");
}

const lines = names.map((name) => [name, (formerNames.get(name) ?? []).join(","), rules(name)].join("\t"));
writeFileSync(target, `${version}\n${lines.join("\n")}\n`);
console.log(`${version}: ${names.length} time zones, ${[...formerNames.values()].flat().length} former names`);
