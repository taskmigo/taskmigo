import assert from "node:assert/strict";
import test from "node:test";
import { blobHash, selectGenerationConfig, verifyManifest } from "./shadcn-provenance.mjs";

const path = "src/components/button.tsx";
const second = "src/components/select.tsx";
const oldBlob = blobHash(Buffer.from("original"));
const newBlob = blobHash(Buffer.from("official replacement"));
const entry = { item: "button", blob: oldBlob, generation: { runId: "123" } };
const previous = {
  repository: "https://github.com/shadcn-ui/ui",
  registry: "base-vega",
  cliVersion: "4.24.1",
  generation: { runId: "123" },
  files: { [path]: entry },
};
const changed = { ...previous, files: { [path]: { item: "button", blob: newBlob } } };
const unchangedHashes = { [path]: oldBlob };
const changedHashes = { [path]: newBlob };
const unexpected = () => assert.fail("unexpected generation");

test("unchanged accepted bytes and component removal require no registry access", async () => {
  assert.equal(await verifyManifest(previous, structuredClone(previous), unchangedHashes, unexpected), 0);
  assert.equal(await verifyManifest(previous, { ...previous, files: {} }, {}, unexpected), 0);
});

test("changed and new components are regenerated in one batch", async () => {
  const selectBlob = blobHash(Buffer.from("official select"));
  const current = { ...changed, files: { ...changed.files, [second]: { item: "select", blob: selectBlob } } };
  assert.equal(
    await verifyManifest(previous, current, { ...changedHashes, [second]: selectBlob }, async (items) => {
      assert.deepEqual(items, ["button", "select"]);
      return current.files;
    }),
    2,
  );
});

test("changing source and hash together does not bypass official comparison", async () => {
  await assert.rejects(
    verifyManifest(previous, changed, changedHashes, async () => previous.files),
    /independent official CLI output/,
  );
  assert.equal(await verifyManifest(previous, changed, changedHashes, async () => changed.files), 1);
});

test("reject changed source with an unchanged hash or an unlisted component", async () => {
  await assert.rejects(verifyManifest(previous, previous, changedHashes, unexpected), /does not match its manifest/);
  await assert.rejects(
    verifyManifest(previous, previous, { ...unchangedHashes, [second]: newBlob }, unexpected),
    /inventory differs/,
  );
});

test("reject untrusted component names, old provenance claims and generator changes", async () => {
  const invalid = { ...changed, files: { [path]: { item: "--help", blob: newBlob } } };
  await assert.rejects(verifyManifest(previous, invalid, changedHashes, unexpected), /does not match its manifest/);
  const forged = { ...changed, files: { [path]: { ...changed.files[path], generation: entry.generation } } };
  await assert.rejects(verifyManifest(previous, forged, changedHashes, unexpected), /item and blob record/);
  for (const patch of [{ cliVersion: "5.0.0" }, { registry: "radix-vega" }, { generation: { runId: "456" } }]) {
    await assert.rejects(
      verifyManifest(previous, { ...previous, ...patch }, unchangedHashes, unexpected),
      /trusted generator configuration/,
    );
  }
});

test("only the reviewed Vega-to-Rhea migration can change style, and all files are regenerated", async () => {
  const config = { style: "base-vega", iconLibrary: "lucide" };
  const rheaConfig = { ...config, style: "base-rhea" };
  const current = { ...previous, registry: "base-rhea", files: { [path]: { item: "button", blob: oldBlob } } };
  const selected = selectGenerationConfig(previous, current, config, rheaConfig);
  assert.deepEqual(selected.config, rheaConfig);
  assert.deepEqual(selected.manifest.files, {});
  assert.equal(
    await verifyManifest(selected.manifest, current, unchangedHashes, async (items) => {
      assert.deepEqual(items, ["button"]);
      return current.files;
    }),
    1,
  );
  await assert.rejects(
    verifyManifest(selected.manifest, current, unchangedHashes, async () => changed.files),
    /independent official CLI output/,
  );
  await assert.rejects(
    verifyManifest(selected.manifest, { ...current, cliVersion: "5.0.0" }, unchangedHashes, unexpected),
    /trusted generator configuration/,
  );
  assert.throws(
    () => selectGenerationConfig(previous, current, config, { ...rheaConfig, iconLibrary: "other" }),
    /preserve configuration/,
  );
  assert.throws(
    () => selectGenerationConfig(previous, { ...current, files: {} }, config, rheaConfig),
    /complete component inventory/,
  );
  assert.throws(
    () =>
      selectGenerationConfig(previous, { ...previous, registry: "radix-rhea" }, config, {
        ...config,
        style: "radix-rhea",
      }),
    /Review registry configuration/,
  );
});
