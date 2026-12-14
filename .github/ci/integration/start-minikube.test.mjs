import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./start-minikube.sh", import.meta.url));
const digest = "sha256:4a1c825b61479e6c898851ea66f13c620aaeab6002746e95067fc2c4b38a0b24";
const mirror = "docker.io/kicbase/stable:v0.0.51@" + digest;
const primary = "gcr.io/k8s-minikube/kicbase:v0.0.51@" + digest;

function runFixture(t, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "taskmigo-kic-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(
    join(dir, "docker"),
    "#!/usr/bin/env bash\n" +
      "set -eu\n" +
      'case "$1" in\n' +
      "  image)\n" +
      '    if [[ "$2" == inspect ]]; then exit 1; fi\n' +
      '    if [[ "$2" == tag ]]; then printf \'%s\' "$3" > "$STATE"; exit 0; fi\n' +
      "    ;;\n" +
      "  pull)\n" +
      '    echo "pull $2"\n' +
      '    if [[ "$2" == docker.io/* && "${FAIL_MIRROR:-0}" == 1 ]] || [[ "${FAIL_ALL:-0}" == 1 ]]; then exit 1; fi\n' +
      "    exit 0\n" +
      "    ;;\n" +
      "  images)\n" +
      '    image=$(cat "$STATE")\n' +
      '    echo "${image#docker.io/}"\n' +
      "    exit 0\n" +
      "    ;;\n" +
      "esac\n" +
      "exit 9\n",
    { mode: 0o700 },
  );
  writeFileSync(
    join(dir, "minikube"),
    "#!/usr/bin/env bash\n" +
      'if [[ "$1" == version ]]; then\n' +
      '  echo "${FAKE_VERSION:-v1.39.0}"\n' +
      "else\n" +
      "  printf 'start %s\\n' \"$*\"\n" +
      "fi\n",
    { mode: 0o700 },
  );
  const result = spawnSync("bash", [script, "start", "-p", "minikube", "--kubernetes-version=v1.37.0"], {
    encoding: "utf8",
    timeout: 10_000,
    env: { ...process.env, PATH: dir + ":" + process.env.PATH, STATE: join(dir, "state"), ...env },
  });
  assert.ifError(result.error);
  return { ...result, output: result.stdout + result.stderr };
}

test("starts Minikube only after the official mirror image is available by digest", (t) => {
  const result = runFixture(t);
  assert.equal(result.status, 0);
  assert.ok(result.output.includes("pull " + mirror));
  assert.ok(result.output.includes("--base-image=" + mirror));
  assert.ok(result.output.includes("--kubernetes-version=v1.37.0"));
  assert.ok(!result.output.includes("pull " + primary));
});

test("uses the other official registry with the same digest if the mirror fails", (t) => {
  const result = runFixture(t, { FAIL_MIRROR: "1" });
  assert.equal(result.status, 0);
  assert.ok(result.output.includes("pull " + mirror));
  assert.ok(result.output.includes("pull " + primary));
  assert.ok(result.output.includes("--base-image=" + primary));
});

test("does not start a cluster if neither pinned image is available", (t) => {
  const result = runFixture(t, { FAIL_ALL: "1" });
  assert.equal(result.status, 1);
  assert.ok(result.output.includes("Neither official registry supplied"));
  assert.ok(!result.output.includes("--base-image="));
});

test("fails closed if the pinned Minikube version changes", (t) => {
  const result = runFixture(t, { FAKE_VERSION: "v1.40.0" });
  assert.equal(result.status, 1);
  assert.ok(result.output.includes("review the upstream KIC image pin"));
  assert.ok(!result.output.includes("pull "));
});
