import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const legacyPattern = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d{3}$/;
const canonicalPattern = /^([A-Z]+(?:-[A-Z]+)*)-(BR|FR|UI|AC)-(\d{4})$/;
const capabilities = new Set([
  "AUDIT",
  "AUTHENTICATION",
  "AUTHORIZATION",
  "EMAIL",
  "GENERAL",
  "GROUP",
  "INSTALLATION",
  "QUERY",
  "QUERY-PAGINATION",
  "QUERY-SORT",
  "TICKET",
  "TICKET-FIELD",
  "TICKET-QUERY",
  "TICKET-TEMPLATE",
  "TICKET-TYPE",
  "USER",
  "USER-RETENTION",
  "WORKSPACE",
]);
const tokenPattern = /\b[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d{3,}\b/g;

export function isCanonical(id) {
  const match = canonicalPattern.exec(id);
  return Boolean(match && capabilities.has(match[1]) && Number(match[3]) > 0);
}

export function requirementIds(text) {
  return new Set(text.match(tokenPattern) ?? []);
}

export function scanRequirements(documents) {
  const owners = new Map();
  const references = new Set();
  const errors = [];

  for (const [path, text] of Object.entries(documents)) {
    let headingId;
    let headingLabelSeen = false;

    for (const [index, line] of text.split("\n").entries()) {
      const location = path + ":" + (index + 1);
      const heading = /^#{1,6}\s+([A-Za-z][A-Za-z0-9-]*-\d+) — /.exec(line);
      const label = /^(?:- )?\*\*(?:Business rules \()?([^*]+?)(?:\))?:\*\*/.exec(line);
      const verification = /^([A-Z][A-Z0-9-]*-\d{3,}.*?): Verify /.exec(line);

      if (/^#{1,6}\s/.test(line)) {
        headingId = heading?.[1];
        headingLabelSeen = false;
      }

      if (/\b[A-Z][A-Z0-9-]*-\d{3,}[–-]\d{3,}\b/.test(line)) {
        errors.push("Use explicit requirement IDs instead of ranges at " + location);
      }

      for (const id of requirementIds(line)) references.add(id);

      const group = heading?.[1] ?? label?.[1] ?? verification?.[1];
      if (!group) continue;

      for (const [id] of group.matchAll(/\b[A-Za-z][A-Za-z0-9-]*-\d+\b/g)) {
        if (!isCanonical(id)) errors.push("Invalid active requirement ID: " + id + " at " + location);
      }

      const declarations = requirementIds(group);

      for (const id of declarations) {
        if (owners.has(id)) {
          if (id !== headingId || heading || headingLabelSeen) {
            errors.push("Duplicate requirement " + id + " at " + owners.get(id) + " and " + location);
          }
        } else {
          owners.set(id, location);
        }
      }

      if (!heading && headingId && declarations.has(headingId)) headingLabelSeen = true;
    }
  }

  return { owners, references, errors };
}

export function parseRetirements(text) {
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.retired) || Object.keys(data).length !== 1) {
    throw new Error("Retirement registry must contain a retired array.");
  }

  const entries = new Map();

  for (const entry of data.retired) {
    if (
      !entry ||
      Object.keys(entry).sort().join(",") !== "id,issue,reason,replacedBy" ||
      typeof entry.id !== "string" ||
      !(legacyPattern.test(entry.id) || isCanonical(entry.id)) ||
      typeof entry.reason !== "string" ||
      !entry.reason.trim() ||
      !Number.isSafeInteger(entry.issue) ||
      entry.issue <= 0 ||
      !Array.isArray(entry.replacedBy) ||
      entry.replacedBy.some((id) => typeof id !== "string" || !isCanonical(id) || id === entry.id) ||
      new Set(entry.replacedBy).size !== entry.replacedBy.length ||
      entries.has(entry.id)
    ) {
      throw new Error("Invalid or duplicate retirement: " + JSON.stringify(entry));
    }

    entries.set(entry.id, entry);
  }

  return entries;
}

export function validateIdentity(base, current, oldRetirements, retirements) {
  const errors = [...current.errors];
  const maxima = new Map();
  const allocations = new Map();

  for (const id of [...base, ...oldRetirements.keys()]) {
    if (!isCanonical(id)) continue;
    const group = id.slice(0, -5);
    maxima.set(group, Math.max(maxima.get(group) ?? 0, Number(id.slice(-4))));
  }

  for (const id of current.references) {
    if (!current.owners.has(id)) errors.push("Reference without an active declaration: " + id);
    if (!isCanonical(id)) errors.push("Invalid active requirement ID: " + id);
  }

  for (const id of current.owners.keys()) {
    if (retirements.has(id)) errors.push("Retired requirement cannot be active: " + id);
    if (!base.has(id) && isCanonical(id)) {
      const group = id.slice(0, -5);
      const numbers = allocations.get(group) ?? [];
      numbers.push(Number(id.slice(-4)));
      allocations.set(group, numbers);
    }
  }

  for (const [group, numbers] of allocations) {
    const maximum = maxima.get(group) ?? 0;

    numbers
      .sort((left, right) => left - right)
      .forEach((number, index) => {
        if (number !== maximum + index + 1) {
          errors.push(
            "New requirement must advance the sequence without gaps: " + group + "-" + String(number).padStart(4, "0"),
          );
        }
      });
  }

  for (const id of base) {
    if (!current.owners.has(id) && !retirements.has(id)) {
      errors.push("Requirement disappeared without retirement: " + id);
    }
  }

  for (const [id, previous] of oldRetirements) {
    const entry = retirements.get(id);
    if (
      !entry ||
      entry.reason !== previous.reason ||
      entry.issue !== previous.issue ||
      JSON.stringify(entry.replacedBy) !== JSON.stringify(previous.replacedBy)
    ) {
      errors.push("Existing retirement is immutable: " + id);
    }
  }

  for (const [id, entry] of retirements) {
    if (oldRetirements.has(id)) continue;
    if (!base.has(id)) errors.push("Cannot retire an unknown requirement: " + id);

    for (const replacement of entry.replacedBy) {
      if (!current.owners.has(replacement) || retirements.has(replacement)) {
        errors.push("Replacement must be active: " + replacement + " (retiring " + id + ")");
      }
    }
  }

  return errors;
}

export function readRequirements(directory) {
  const documents = {};

  function visit(parent) {
    for (const entry of readdirSync(parent, { withFileTypes: true })) {
      const path = join(parent, entry.name);

      if (entry.isDirectory()) visit(path);
      else if (entry.isFile() && path.endsWith(".md")) documents[path] = readFileSync(path, "utf8");
    }
  }

  visit(directory);

  return documents;
}

export function activeRequirementIds(directory) {
  const current = scanRequirements(readRequirements(directory));
  const retired = parseRetirements(readFileSync(join(directory, "retired-requirements.json"), "utf8"));
  const errors = validateIdentity(new Set(current.owners.keys()), current, retired, retired);
  if (errors.length) throw new Error(errors.join("\n"));

  return new Set(current.owners.keys());
}
