import assert from "node:assert/strict";
import { test } from "node:test";

import { parseRetirements, scanRequirements, validateIdentity } from "./requirement-identity.mjs";

const first = "TICKET-FR-0001";
const second = "TICKET-FR-0002";
const third = "TICKET-FR-0003";
const empty = new Map();
const scan = (text) => scanRequirements({ "tickets.md": text });
const entry = (id, replacedBy = []) => ({ id, issue: 500, reason: "Superseded", replacedBy });
const retire = (...entries) => parseRetirements(JSON.stringify({ retired: entries }));

test("requires explicit canonical declarations instead of ranges", () => {
  const current = scan("### TICKET-FR-0001 — Title\n**TICKET-FR-0001, TICKET-FR-0002:** Rule.\nSee TICKET-FR-0002.");
  assert.deepEqual([...current.owners.keys()], [first, second]);
  assert.deepEqual(current.errors, []);
  assert.equal(scan("See TICKET-FR-0002.").owners.size, 0);
  assert.match(scan("**TICKET-FR-0001–0002:** Rule.").errors.join(), /explicit/);
});

test("permits moving and editing an existing ID, but rejects rename, removal and duplicate ownership", () => {
  const base = new Set([first]);
  const moved = scanRequirements({ "other.md": "### TICKET-FR-0001 — New title\nNew wording." });
  assert.deepEqual(validateIdentity(base, moved, empty, empty), []);
  assert.match(validateIdentity(base, scan("### TICKET-FR-0002 — Title"), empty, empty).join(), /disappeared/);
  assert.match(validateIdentity(base, scan("See TICKET-FR-0001."), empty, empty).join(), /disappeared/);
  const duplicate = scan("### TICKET-FR-0001 — First\n### TICKET-FR-0001 — Second");
  assert.match(validateIdentity(base, duplicate, empty, empty).join(), /Duplicate/);
});

test("enforces the approved capability, type, nonzero four-digit sequence and monotonic allocation", () => {
  for (const id of [
    "TKT-FR-001",
    "TICKET-FR-01",
    "ticket-fr-0001",
    "TICKET-VER-0001",
    "UNKNOWN-FR-0001",
    "TICKET-FR-0000",
  ]) {
    assert.match(validateIdentity(new Set(), scan("### " + id + " — Invalid"), empty, empty).join(), /Invalid/);
  }

  const base = new Set([third]);
  assert.match(
    validateIdentity(base, scan("### TICKET-FR-0003 — Existing\n### TICKET-FR-0002 — Gap"), empty, empty).join(),
    /advance the sequence/,
  );
  assert.deepEqual(
    validateIdentity(base, scan("### TICKET-FR-0003 — Existing\n### TICKET-FR-0004 — Next"), empty, empty),
    [],
  );
  assert.match(
    validateIdentity(base, scan("### TICKET-FR-0003 — Existing\n### TICKET-FR-0005 — Gap"), empty, empty).join(),
    /without gaps/,
  );
  const priorRetirement = retire(entry(third));
  assert.deepEqual(
    validateIdentity(
      new Set([first]),
      scan("### TICKET-FR-0001 — Existing\n### TICKET-FR-0004 — Next"),
      priorRetirement,
      priorRetirement,
    ),
    [],
  );
});

test("requires explicit retirement and an active replacement", () => {
  const base = new Set([first]);
  const current = scan("### TICKET-FR-0002 — Replacement");
  assert.deepEqual(validateIdentity(base, current, empty, retire(entry(first, [second]))), []);
  assert.match(validateIdentity(base, current, empty, retire(entry(first, [third]))).join(), /Replacement/);
  assert.match(validateIdentity(base, current, empty, retire(entry(third))).join(), /unknown requirement/);
  assert.match(
    validateIdentity(base, scan("### TICKET-FR-0002 — New\nSee TICKET-FR-0001."), empty, retire(entry(first))).join(),
    /Reference/,
  );
});

test("retired identities cannot be deleted, changed or reused", () => {
  const previous = retire(entry(first, [second]));
  const base = new Set([second]);
  const current = scan("### TICKET-FR-0002 — Replacement");
  assert.deepEqual(validateIdentity(base, current, previous, previous), []);
  assert.match(validateIdentity(base, current, previous, empty).join(), /immutable/);
  assert.match(validateIdentity(base, current, previous, retire(entry(first))).join(), /immutable/);
  assert.match(
    validateIdentity(
      base,
      scan("### TICKET-FR-0001 — Reused\n### TICKET-FR-0002 — Replacement"),
      previous,
      previous,
    ).join(),
    /cannot be active/,
  );
  assert.throws(() => retire(entry(first), entry(first)), /duplicate/);
  assert.throws(() => retire({ ...entry(first), reason: "" }), /Invalid/);
});

test("retains withdrawn legacy identifiers without allowing new legacy requirements", () => {
  const previous = retire(entry("LOG-001"));
  const current = scan("### TICKET-FR-0001 — First");
  assert.deepEqual(validateIdentity(new Set([first]), current, previous, previous), []);
  assert.match(
    validateIdentity(new Set([first]), current, previous, retire(entry("LOG-001"), entry("LOG-002"))).join(),
    /unknown requirement/,
  );
  assert.match(
    validateIdentity(
      new Set([first]),
      scan("### TICKET-FR-0001 — First\n### LOG-001 — Reused"),
      previous,
      previous,
    ).join(),
    /cannot be active/,
  );
});
