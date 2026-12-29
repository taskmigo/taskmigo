import assert from "node:assert/strict";
import path from "node:path";
import { createFileSystemLayer } from "typescript/fs";
import { API } from "typescript/sync";

using api = new API();
using host = api.createSnapshot();

function verifyCompletion(file, source, expected, forbidden) {
  const document = path.resolve(file);
  const [before, after] = source.split("/*caret*/");

  assert.equal(typeof after, "string");

  using snapshot = host.update({
    fileSystem: createFileSystemLayer([[document, before + after]]),
    openFiles: [document],
  });

  const project = snapshot.getDefaultProjectForFile(document);
  const entries = project?.languageService.getCompletionsAtPosition(document, before.length)?.entries ?? [];
  // The language service displays optional object properties with a trailing question mark.
  const labels = new Set(entries.map((entry) => entry.name.replace(/\?$/, "")));

  for (const label of expected) {
    assert.ok(labels.has(label), "Missing completion " + label + " at " + source + ": " + [...labels].join(", "));
  }
  for (const label of forbidden) {
    assert.ok(!labels.has(label), "Unexpected completion " + label);
  }
  console.log("Verified completions: " + expected.join(", "));
}

const kernelFile = "packages/kernel/src/communication.unit.test.ts";
const reactFile = "packages/sdk-react/src/sdk-provider.browser.test.tsx";

const direct =
  'import { createClient } from "@taskmigo/sdk";\nconst { sdk } = createClient(new MessageChannel().port1);\n';

const react = 'import { useSDK } from "#/index.ts";\nfunction Example() { const sdk = useSDK();\n';

const extended = `import { createContractClient } from "@taskmigo/sdk";
import { defineService, runtimeContract } from "@taskmigo/protocol";
const ready = runtimeContract.ping.output;
const echo = defineService({ first: { input: ready.array(), output: ready }, values: { output: ready.array() } });
const { sdk } = createContractClient({ runtime: runtimeContract, echo }, new MessageChannel().port1);
`;

verifyCompletion(
  kernelFile,
  direct + "sdk./*caret*/",
  [
    "runtime",
    "language",
    "ticketFields",
    "tickets",
    "ticketTypes",
    "users",
    "groups",
    "roles",
    "statements",
    "audit",
    "configuration",
    "uiAccess",
  ],
  ["missing", "echo", "close", "onTerminated"],
);

verifyCompletion(kernelFile, direct + "sdk.runtime./*caret*/", ["ping"], ["missing"]);
verifyCompletion(kernelFile, direct + "sdk.users./*caret*/", ["list"], ["request"]);

verifyCompletion(
  kernelFile,
  direct + "sdk.ticketTypes./*caret*/",
  ["listTemplates", "getTemplate", "createTemplate"],
  ["request"],
);

verifyCompletion(
  kernelFile,
  direct + "sdk.ticketTypes.createTemplate({ /*caret*/ });",
  ["id", "expectedTemplateVersionId", "fields"],
  ["path", "method"],
);

verifyCompletion(kernelFile, direct + "sdk.uiAccess./*caret*/", ["get", "resources"], ["request"]);
verifyCompletion(kernelFile, direct + "sdk.uiAccess.get({ /*caret*/ });", ["organizationId"], ["path"]);

verifyCompletion(kernelFile, direct + "sdk.tickets./*caret*/", ["list", "get", "create", "update"], ["request"]);

verifyCompletion(
  kernelFile,
  direct + "sdk.tickets.list({ /*caret*/ });",
  ["page", "pageSize", "search", "status", "ticketTypeId", "sortBy", "expression", "sorts"],
  ["path", "filterBy"],
);

verifyCompletion(
  kernelFile,
  direct + "sdk.language.analyze({ /*caret*/ });",
  ["context", "source"],
  ["cursor", "path", "method"],
);

verifyCompletion(kernelFile, direct + "sdk.language.schema({ /*caret*/ });", ["context"], ["source", "cursor"]);

verifyCompletion(kernelFile, direct + "sdk.users.list({ /*caret*/ });", ["page", "pageSize"], ["path"]);
verifyCompletion(kernelFile, direct + "sdk.runtime.ping({ /*caret*/ });", ["signal"], ["unknown"]);

verifyCompletion(
  reactFile,
  react + "sdk./*caret*/\n}",
  [
    "runtime",
    "language",
    "ticketFields",
    "tickets",
    "ticketTypes",
    "users",
    "groups",
    "roles",
    "statements",
    "audit",
    "configuration",
    "uiAccess",
  ],
  ["missing", "close", "onTerminated"],
);

verifyCompletion(
  reactFile,
  react + "sdk.ticketFields./*caret*/\n}",
  ["list", "get", "create", "updateLabels", "archive"],
  ["request", "close", "reactivate"],
);

verifyCompletion(kernelFile, direct + "sdk.ticketFields.get({ /*caret*/ });", ["id"], ["path", "method"]);
verifyCompletion(kernelFile, direct + "sdk.ticketFields.archive({ /*caret*/ });", ["id"], ["status", "labels"]);

verifyCompletion(reactFile, react + "sdk.runtime./*caret*/\n}", ["ping"], ["missing"]);
verifyCompletion(reactFile, react + "sdk.runtime.ping({ /*caret*/ });\n}", ["signal"], ["unknown"]);

verifyCompletion(kernelFile, extended + "sdk./*caret*/", ["runtime", "echo"], ["missing", "close", "onTerminated"]);

verifyCompletion(kernelFile, extended + "sdk.echo./*caret*/", ["first", "values"], ["missing"]);
verifyCompletion(kernelFile, extended + 'sdk.echo.first(["ready"], { /*caret*/ });', ["signal"], ["unknown"]);
