import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";

async function* readMessages(stream) {
  let buffer = Buffer.alloc(0);
  for await (const chunk of stream) {
    buffer = Buffer.concat([buffer, chunk]);
    while (true) {
      const separator = buffer.indexOf("\r\n\r\n");
      if (separator === -1) {
        break;
      }
      const header = buffer.subarray(0, separator).toString("ascii");
      const length = Number(/Content-Length: (\d+)/i.exec(header)?.[1]);

      assert.ok(Number.isSafeInteger(length) && length >= 0, "Invalid LSP Content-Length");
      const end = separator + 4 + length;
      if (buffer.length < end) {
        break;
      }
      const message = JSON.parse(buffer.subarray(separator + 4, end).toString("utf8"));

      buffer = buffer.subarray(end);

      yield message;
    }
  }
}

const child = spawn(path.resolve("node_modules/.bin/tsc"), ["--lsp", "--stdio"], {
  stdio: ["pipe", "pipe", "inherit"],
});

const messages = readMessages(child.stdout);
const deadline = setTimeout(() => child.kill(), 30_000);
let sequence = 0;

function send(message) {
  const body = JSON.stringify({ jsonrpc: "2.0", ...message });

  child.stdin.write("Content-Length: " + Buffer.byteLength(body) + "\r\n\r\n" + body);
}

async function request(method, parameters) {
  const id = ++sequence;

  send({ id, method, params: parameters });
  for await (const message of {
    [Symbol.asyncIterator]: () => ({
      next: () => messages.next(),
    }),
  }) {
    if (message.id === id && !message.method) {
      assert.equal(message.error, undefined, JSON.stringify(message.error));

      return message.result;
    }
    if (message.method && message.id !== undefined) {
      if (message.method === "workspace/configuration") {
        send({ id: message.id, result: message.params.items.map(() => ({})) });
      } else {
        send({ id: message.id, error: { code: -32_601, message: "Unsupported client request" } });
      }
    }
  }

  throw new Error("Native TypeScript language server exited before " + method);
}

async function verifyCompletion(file, source, expected, forbidden) {
  const uri = pathToFileURL(path.resolve(file)).href;
  const [before, after] = source.split("/*caret*/");

  assert.equal(typeof after, "string");
  const lines = before.split("\n");
  const position = { line: lines.length - 1, character: lines.at(-1).length };
  const text = before + after;

  send({
    method: "textDocument/didOpen",
    params: {
      textDocument: { uri, languageId: file.endsWith(".tsx") ? "typescriptreact" : "typescript", version: 1, text },
    },
  });

  const result = await request("textDocument/completion", { textDocument: { uri }, position });

  const items = Array.isArray(result) ? result : (result?.items ?? []);
  // The native LSP displays optional object properties with a trailing question mark.
  const labels = new Set(items.map((item) => item.label.replace(/\?$/, "")));

  for (const label of expected) {
    assert.ok(labels.has(label), "Missing completion " + label + " at " + source + ": " + [...labels].join(", "));
  }
  for (const label of forbidden) {
    assert.ok(!labels.has(label), "Unexpected completion " + label);
  }
  send({ method: "textDocument/didClose", params: { textDocument: { uri } } });
  console.log("Verified completions: " + expected.join(", "));
}

const kernelFile = "packages/kernel/src/communication.test.ts";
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

try {
  const rootUri = pathToFileURL(process.cwd()).href;

  const initialized = await request("initialize", {
    processId: process.pid,
    rootUri,
    workspaceFolders: [{ uri: rootUri, name: "client" }],
    capabilities: {},
  });

  assert.ok(initialized.capabilities.completionProvider, "Native LSP must provide completions");
  send({ method: "initialized", params: {} });

  await verifyCompletion(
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
      "workspace",
      "timeZones",
    ],
    ["missing", "echo", "close", "onTerminated"],
  );

  await verifyCompletion(kernelFile, direct + "sdk.runtime./*caret*/", ["ping"], ["missing"]);
  await verifyCompletion(kernelFile, direct + "sdk.users./*caret*/", ["list"], ["request"]);

  await verifyCompletion(
    kernelFile,
    direct + "sdk.ticketTypes./*caret*/",
    ["listTemplates", "getTemplate", "createTemplate"],
    ["request"],
  );

  await verifyCompletion(
    kernelFile,
    direct + "sdk.ticketTypes.createTemplate({ /*caret*/ });",
    ["id", "expectedTemplateVersionId", "fields"],
    ["path", "method"],
  );

  await verifyCompletion(
    kernelFile,
    direct + "sdk.timeZones./*caret*/",
    ["catalog", "preference", "setPreference", "convert"],
    ["request"],
  );

  await verifyCompletion(kernelFile, direct + "sdk.workspace./*caret*/", ["canRead"], ["request"]);
  await verifyCompletion(kernelFile, direct + "sdk.workspace.canRead({ /*caret*/ });", ["destination"], ["path"]);

  await verifyCompletion(
    kernelFile,
    direct + "sdk.tickets./*caret*/",
    ["list", "get", "create", "update"],
    ["request"],
  );

  await verifyCompletion(
    kernelFile,
    direct + "sdk.tickets.list({ /*caret*/ });",
    ["page", "pageSize", "search", "status", "ticketTypeId", "sortBy", "expression", "sorts"],
    ["path", "filterBy"],
  );

  await verifyCompletion(
    kernelFile,
    direct + "sdk.language.analyze({ /*caret*/ });",
    ["context", "source"],
    ["cursor", "path", "method"],
  );

  await verifyCompletion(kernelFile, direct + "sdk.language.schema({ /*caret*/ });", ["context"], ["source", "cursor"]);

  await verifyCompletion(kernelFile, direct + "sdk.users.list({ /*caret*/ });", ["page", "pageSize"], ["path"]);
  await verifyCompletion(kernelFile, direct + "sdk.runtime.ping({ /*caret*/ });", ["signal"], ["unknown"]);

  await verifyCompletion(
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
      "workspace",
      "timeZones",
    ],
    ["missing", "close", "onTerminated"],
  );

  await verifyCompletion(
    reactFile,
    react + "sdk.ticketFields./*caret*/\n}",
    ["list", "get", "create", "rename", "archive"],
    ["request", "close", "reactivate"],
  );

  await verifyCompletion(kernelFile, direct + "sdk.ticketFields.get({ /*caret*/ });", ["id"], ["path", "method"]);
  await verifyCompletion(kernelFile, direct + "sdk.ticketFields.archive({ /*caret*/ });", ["id"], ["status", "label"]);

  await verifyCompletion(reactFile, react + "sdk.runtime./*caret*/\n}", ["ping"], ["missing"]);
  await verifyCompletion(reactFile, react + "sdk.runtime.ping({ /*caret*/ });\n}", ["signal"], ["unknown"]);

  await verifyCompletion(
    kernelFile,
    extended + "sdk./*caret*/",
    ["runtime", "echo"],
    ["missing", "close", "onTerminated"],
  );

  await verifyCompletion(kernelFile, extended + "sdk.echo./*caret*/", ["first", "values"], ["missing"]);
  await verifyCompletion(kernelFile, extended + 'sdk.echo.first(["ready"], { /*caret*/ });', ["signal"], ["unknown"]);
  await request("shutdown");
  send({ method: "exit" });
} finally {
  clearTimeout(deadline);
  child.kill();
}
