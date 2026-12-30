import assert from "node:assert/strict";
import { test } from "node:test";

import {
  scenarioGroups,
  specIdentity,
  smokeLimit,
  validateScenario,
  validateSmoke,
  validateSpecLayout,
  validateSteps,
  validateTags,
} from "./scenario-validator.mjs";

test("validates scenario groups and optional requirement references independently", () => {
  const known = new Set(["AUTHENTICATION-FR-0001", "TICKET-AC-0004"]);
  const groups = ["Sign-in"];
  const requirement = (description) => ({ type: "requirement", description });

  assert.deepEqual(validateScenario(groups, [requirement("AUTHENTICATION-FR-0001")], known), []);
  assert.deepEqual(validateScenario(groups, [], known), []);
  assert.deepEqual(validateScenario([...groups, "Without JavaScript"], [], known), []);
  assert.notEqual(validateScenario([], [], known).length, 0);
  assert.notEqual(validateScenario(["Feature: Sign-in"], [], known).length, 0);
  assert.notEqual(validateScenario(groups, [requirement("TICKET-AC-9999")], known).length, 0);
  assert.notEqual(validateScenario(groups, [requirement(undefined)], known).length, 0);
});

test("reserves tags for execution selection and rejects requirement-shaped tags", () => {
  assert.deepEqual(validateTags(["@smoke", "@auth", "@bff", "@login"]), []);
  assert.deepEqual(validateTags([]), []);
  for (const tag of ["@business", "@technical", "@AUTHENTICATION-FR-0001", "@ticket-ac-0004", "@TKT-FR-001"]) {
    assert.equal(validateTags([tag]).length, 1);
  }
});

test("keeps the smoke set small and free of scenarios that measure time or disturb the system", () => {
  const smoke = (path) => ({ path, title: path, tags: ["@smoke"] });
  const set = Array.from({ length: smokeLimit }, (_, index) => smoke(`ticket/group-${index}.e2e.spec.ts`));
  const other = { path: "resilience/redis-outage.e2e.spec.ts", title: "outage", tags: [] };

  assert.deepEqual(validateSmoke([...set, other]), []);
  assert.equal(validateSmoke([...set, smoke("user/one-more.e2e.spec.ts")]).length, 1);
  assert.equal(validateSmoke([smoke("performance/user-list.e2e.spec.ts")]).length, 1);
  assert.equal(validateSmoke([smoke("resilience/redis-outage.e2e.spec.ts")]).length, 1);
});

test("derives a single Feature from the folder for all scenario group files", () => {
  assert.deepEqual(specIdentity("authentication/sign-in.e2e.spec.ts"), { feature: "authentication", group: "sign-in" });
  assert.deepEqual(specIdentity("authentication/session.e2e.spec.ts"), { feature: "authentication", group: "session" });
  assert.deepEqual(specIdentity("ticket-type/lifecycle.e2e.spec.ts"), { feature: "ticket-type", group: "lifecycle" });
  assert.deepEqual(validateSpecLayout("infrastructure/browser-api.e2e.spec.ts"), []);
  for (const path of [
    "auth/login.e2e.spec.ts",
    "bff/ticket-edit.e2e.spec.ts",
    "business/ticket.e2e.spec.ts",
    "technical/csrf.e2e.spec.ts",
    "ticket.e2e.spec.ts",
    "ticket/types/edit.e2e.spec.ts",
  ]) {
    assert.notEqual(validateSpecLayout(path).length, 0);
  }
});

test("discovers behavior groups rather than using describe titles as Features", () => {
  const root = { type: "root", title: "", parent: undefined };
  const file = { type: "file", title: "Feature: misleading file", parent: root };
  const group = { type: "describe", title: "Sign-in", parent: file };
  const nested = { type: "describe", title: "Without JavaScript", parent: group };

  assert.deepEqual(scenarioGroups({ parent: nested }), ["Sign-in", "Without JavaScript"]);
  assert.deepEqual(scenarioGroups({ parent: file }), []);
});

test("requires meaningful ordered Given, When and Then steps", () => {
  assert.equal(validateSteps(["Given a user", "When they sign in", "Then they are authenticated"]), true);
  assert.equal(
    validateSteps([
      "Given a user",
      "And a Ticket",
      "When they edit",
      "Then it changes",
      "When they reopen",
      "Then it persists",
    ]),
    true,
  );
  assert.equal(validateSteps([]), false);
  assert.equal(validateSteps(["When they sign in", "Then they are authenticated"]), false);
  assert.equal(validateSteps(["Given a user", "Then they are authenticated"]), false);
  assert.equal(validateSteps(["Given a user", "When they sign in"]), false);
  assert.equal(validateSteps(["Given a user", "When they sign in", "Then"]), false);
  assert.equal(validateSteps(["Given a user", "When they sign in", "Then success", "Given another user"]), false);
});
