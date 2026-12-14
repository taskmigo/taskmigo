import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseEnv } from "node:util";
import { chromium } from "playwright";

const webRoot = resolve("hosts/web");
const webRequire = createRequire(resolve(webRoot, "package.json"));
const component = resolve(webRoot, "src/internal/runtime/query/QueryProvider.tsx");
const runtimeModule = resolve("packages/kernel/src/modules/runtime/runtime.ts");
const originalComponent = await readFile(component, "utf8");
const originalModule = await readFile(runtimeModule, "utf8");

const listener = createServer();
listener.listen(0, "127.0.0.1");
await once(listener, "listening");
const address = listener.address();

assert.ok(address && typeof address !== "string");
const port = address.port;

await new Promise((done) => listener.close(done));
const origin = "http://127.0.0.1:" + port;

const environment = parseEnv(await readFile(resolve(webRoot, ".env.example"), "utf8"));

const dev = spawn(
  process.execPath,
  [webRequire.resolve("next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", String(port)],
  {
    cwd: webRoot,
    env: { ...process.env, ...environment, NODE_ENV: "development", TM_BROWSER_HOST_NAME: origin },
    stdio: "inherit",
  },
);

let browser;

async function waitForServer() {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    assert.ok(dev.exitCode === null && dev.signalCode === null, "Next dev exited before startup");
    try {
      const response = await fetch(origin + "/api/dev/kernel-revision", { signal: AbortSignal.timeout(30_000) });
      if (response.ok && /^[a-f0-9]{64}$/.test(await response.text())) {
        return;
      }
    } catch {
      // Wait for the actual development compiler.
    }
    await delay(500);
  }

  throw new Error("Next dev did not become ready");
}

async function ping(page) {
  return page.evaluate(() => {
    const worker = globalThis.__taskmigoHmrProbe.workers[0];
    const { port1, port2 } = new MessageChannel();
    const id = ++globalThis.__taskmigoHmrProbe.sequence;

    worker.postMessage({ kind: "kernel.connect", id }, [port2]);

    return new Promise((resolve, reject) => {
      function close() {
        clearTimeout(timer);
        port1.close();
        worker.postMessage({ kind: "kernel.disconnect", id });
      }

      const timer = setTimeout(() => {
        close();
        reject(new Error("Worker ping timed out"));
      }, 15_000);

      port1.addEventListener(
        "message",
        (event) => {
          close();
          resolve(event.data);
        },
        { once: true },
      );

      port1.start();
      port1.postMessage({ kind: "request", version: 1, id: "hmr", method: "runtime.ping", input: {} });
    });
  });
}

try {
  await waitForServer();
  browser = await chromium.launch();
  const page = await browser.newPage();

  await page.addInitScript(() => {
    const NativeWorker = globalThis.Worker;
    const probe = { document: crypto.randomUUID(), workers: [], sequence: 900_000 };

    globalThis.__taskmigoHmrProbe = probe;
    globalThis.Worker = class Worker extends NativeWorker {
      constructor(...args) {
        super(...args);
        probe.workers.push(this);
      }
    };
  });

  await page.goto(origin, { timeout: 90_000 });
  await page.waitForFunction(() => globalThis.__taskmigoHmrProbe.workers.length === 1, undefined, { timeout: 90_000 });

  const before = await page.evaluate(() => globalThis.__taskmigoHmrProbe.document);
  const initial = await ping(page);

  assert.equal(initial.ok, true);
  assert.equal(initial.result, "ready");

  const changedComponent = originalComponent.replace(
    "{children}</QueryClientProvider>",
    '<span id="hmr-ui-probe">HMR UI</span>{children}</QueryClientProvider>',
  );

  assert.notEqual(changedComponent, originalComponent);
  await writeFile(component, changedComponent);
  await page.locator("#hmr-ui-probe").waitFor({ timeout: 60_000 });
  assert.equal(await page.evaluate(() => globalThis.__taskmigoHmrProbe.document), before);
  assert.equal(await page.evaluate(() => globalThis.__taskmigoHmrProbe.workers.length), 1);
  assert.equal((await ping(page)).result, "ready");
  console.log("Verified UI Fast Refresh retains the document Worker");

  const changedModule = originalModule.replace('return "ready";', 'throw new Error("HMR runtime probe");');

  assert.notEqual(changedModule, originalModule);
  await writeFile(runtimeModule, changedModule);
  await page.waitForFunction(
    (previous) => globalThis.__taskmigoHmrProbe.document !== previous && globalThis.__taskmigoHmrProbe.workers.length === 1,
    before,
    { timeout: 90_000 },
  );

  const changed = await ping(page);

  assert.equal(changed.ok, false);
  assert.equal(changed.error, "INTERNAL_ERROR");
  console.log("Verified Kernel source changes reload the document and execute the new Worker revision");
} finally {
  try {
    await browser?.close();
  } finally {
    if (dev.exitCode === null && dev.signalCode === null) {
      const exited = once(dev, "exit");

      dev.kill();
      await Promise.race([exited, delay(5000)]);
      if (dev.exitCode === null && dev.signalCode === null) {
        dev.kill("SIGKILL");
      }
    }

    await Promise.all([writeFile(component, originalComponent), writeFile(runtimeModule, originalModule)]);
  }
}
