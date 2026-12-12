import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const vendor = "client/packages/shadcn";
const componentPath = "src/components/";
const registryUrl = "https://ui.shadcn.com/r";

export function blobHash(bytes) {
  return createHash("sha1")
    .update("blob " + bytes.length + "\0")
    .update(bytes)
    .digest("hex");
}

function validItem(item) {
  return typeof item === "string" && /^[a-z][a-z0-9-]*$/.test(item);
}

export async function verifyManifest(previous, current, actual, loadReference) {
  for (const key of ["repository", "registry", "cliVersion", "generation"]) {
    if (!isDeepStrictEqual(previous[key], current[key])) {
      throw new Error("Review trusted generator configuration separately before changing " + key);
    }
  }
  const expectedPaths = Object.keys(current.files).sort();
  if (!isDeepStrictEqual(expectedPaths, Object.keys(actual).sort())) {
    throw new Error("Upstream component inventory differs from manifest");
  }
  const changed = [];
  for (const path of expectedPaths) {
    const entry = current.files[path];
    if (
      !validItem(entry.item) ||
      path !== componentPath + entry.item + ".tsx" ||
      !/^[a-f0-9]{40}$/.test(entry.blob) ||
      actual[path] !== entry.blob
    ) {
      throw new Error("Vendored source does not match its manifest: " + path);
    }
    if (!isDeepStrictEqual(previous.files[path], entry)) {
      if (!isDeepStrictEqual(entry, { item: entry.item, blob: entry.blob })) {
        throw new Error("Changed component must use an item and blob record: " + path);
      }
      changed.push(path);
    }
  }
  if (changed.length === 0) {
    return 0;
  }
  const references = await loadReference(changed.map((path) => current.files[path].item));
  for (const path of changed) {
    if (!isDeepStrictEqual(references[path], current.files[path])) {
      throw new Error("Component differs from independent official CLI output: " + path);
    }
  }
  return changed.length;
}

function git(root, ...args) {
  return execFileSync("git", args, { cwd: root, maxBuffer: 16 * 1024 * 1024 });
}

function readGit(root, path) {
  return git(root, "show", "HEAD:" + vendor + "/" + path);
}

function readManifest(root) {
  return JSON.parse(readGit(root, "upstream.json").toString("utf8"));
}

function readConfig(root) {
  return JSON.parse(readGit(root, "components.json").toString("utf8"));
}

function readComponentHashes(root) {
  const paths = git(root, "ls-tree", "-r", "-z", "HEAD", "--", vendor + "/" + componentPath)
    .toString("utf8")
    .split("\0")
    .filter(Boolean);
  return Object.fromEntries(
    paths.map((line) => {
      const match =
        /^100644 blob ([a-f0-9]{40})\tclient\/packages\/shadcn\/(src\/components\/[a-z][a-z0-9-]*\.tsx)$/.exec(line);
      if (!match) {
        throw new Error("Expected a regular generated component file");
      }
      return [match[2], match[1]];
    }),
  );
}

export function generateComponents(manifest, config, items, output) {
  if (
    manifest.repository !== "https://github.com/shadcn-ui/ui" ||
    manifest.registry !== "base-vega" ||
    !/^\d+\.\d+\.\d+$/.test(manifest.cliVersion) ||
    config.style !== manifest.registry ||
    config.rsc !== true ||
    config.iconLibrary !== "lucide" ||
    config.aliases.ui !== "@taskmigo/shadcn" ||
    items.length === 0 ||
    !items.every(validItem)
  ) {
    throw new Error("Invalid trusted Shadcn generation configuration or component names");
  }
  const scratch = mkdtempSync(join(tmpdir(), "shadcn-reference-"));
  const scaffold = join(scratch, "taskmigo-base-ui");
  const run = (args) =>
    execFileSync("pnpm", ["dlx", "shadcn@" + manifest.cliVersion, ...args], {
      cwd: scratch,
      env: { ...process.env, CI: "true", REGISTRY_URL: registryUrl },
      stdio: "inherit",
    });
  try {
    run([
      "init",
      "--base",
      "base",
      "--preset",
      "vega",
      "--template",
      "vite",
      "--name",
      "taskmigo-base-ui",
      "--cwd",
      scratch,
      "--no-monorepo",
      "--yes",
    ]);
    const configPath = join(scaffold, "components.json");
    const generated = JSON.parse(readFileSync(configPath, "utf8"));
    if (generated.style !== config.style || generated.iconLibrary !== config.iconLibrary) {
      throw new Error("Unexpected official scaffold style or icon library");
    }
    generated.rsc = config.rsc;
    generated.aliases.ui = config.aliases.ui;
    writeFileSync(configPath, JSON.stringify(generated, null, 2) + "\n");
    writeFileSync(
      join(scaffold, "tsconfig.json"),
      JSON.stringify(
        {
          compilerOptions: {
            baseUrl: ".",
            paths: {
              "@/*": ["./src/*"],
              "@taskmigo/shadcn": ["./src/components/ui"],
              "@taskmigo/shadcn/*": ["./src/components/ui/*"],
            },
          },
        },
        null,
        2,
      ) + "\n",
    );
    run(["add", ...items, "--cwd", scaffold, "--yes", "--overwrite"]);
    const directory = join(scaffold, "src/components/ui");
    if (output) {
      mkdirSync(join(output, componentPath), { recursive: true });
    }
    const files = Object.fromEntries(
      readdirSync(directory, { withFileTypes: true }).map((file) => {
        const item = file.name.slice(0, -4);
        if (!file.isFile() || !file.name.endsWith(".tsx") || !validItem(item)) {
          throw new Error("Unexpected generated file: " + file.name);
        }
        const bytes = readFileSync(join(directory, file.name));
        const path = componentPath + file.name;
        if (output) {
          writeFileSync(join(output, path), bytes);
        }
        return [path, { item, blob: blobHash(bytes) }];
      }),
    );
    if (output) {
      writeFileSync(join(output, "files.json"), JSON.stringify(files, null, 2) + "\n");
    }
    return files;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export async function verifyRevisions(trusted, candidate) {
  const previous = readManifest(trusted);
  const current = readManifest(candidate);
  const config = readConfig(trusted);
  if (!isDeepStrictEqual(config, readConfig(candidate))) {
    throw new Error("Review registry configuration separately from component changes");
  }
  const count = await verifyManifest(previous, current, readComponentHashes(candidate), (items) =>
    generateComponents(previous, config, items),
  );
  console.log("Verified " + count + " changed Shadcn components against independent official output.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [command, trusted, argument, ...items] = process.argv.slice(2);
  if (command === "verify" && trusted && argument && items.length === 0) {
    await verifyRevisions(trusted, argument);
  } else if (command === "generate" && trusted && argument) {
    generateComponents(readManifest(trusted), readConfig(trusted), items, resolve(argument));
  } else {
    throw new Error("Usage: verify <trusted> <candidate> or generate <trusted> <output> <items...>");
  }
}
