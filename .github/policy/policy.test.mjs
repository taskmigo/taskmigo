import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readlinkSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (path) => readFileSync(resolve(root, path), "utf8");
const files = execFileSync("git", ["ls-files", "-z"], {
  cwd: root,
  encoding: "utf8",
})
  .split("\0")
  .filter(Boolean);

const writer = ".agents/skills/product-specification-writer/SKILL.md";
const template = ".agents/skills/product-specification-writer/references/template.md";
const e2eWriter = ".agents/skills/e2e-test-writer/SKILL.md";
const qualityControlAgent = ".claude/agents/quality-control.md";
const qualityControlStandard = "docs/engineering/standards/independent-quality-control.md";
const componentWriter = ".agents/skills/component-specification-writer/SKILL.md";
const componentTemplate = ".agents/skills/component-specification-writer/references/template.md";
const componentExample = ".agents/skills/component-specification-writer/references/example.md";
const architectureWriter = ".agents/skills/architecture-documentation-writer/SKILL.md";
const issueAuditor = ".agents/skills/github-issue-auditor/SKILL.md";
const dependencyUpgrader = ".agents/skills/dependency-upgrader/SKILL.md";
const openPencil = ".agents/skills/openpencil/SKILL.md";
const architectureTemplate = ".agents/skills/architecture-documentation-writer/references/template.md";
const architectureExample = ".agents/skills/architecture-documentation-writer/references/example.md";
const architectureEvaluation = ".agents/skills/architecture-documentation-writer/references/evaluation.md";
const required = [
  "AGENTS.md",
  "CONTRIBUTING.md",
  "server/AGENTS.md",
  "server/ARCHITECTURE.md",
  "docs/engineering/client/native-typescript.md",
  writer,
  template,
  componentWriter,
  e2eWriter,
  qualityControlAgent,
  qualityControlStandard,
  "testing/cases/README.md",
  componentTemplate,
  componentExample,
  architectureWriter,
  architectureTemplate,
  architectureExample,
  architectureEvaluation,
  "docs/index.md",
  "docs/runbooks/ci/README.md",
  "docs/runbooks/ci/evidence.md",
  "docs/engineering/server/testing.md",
  "docs/engineering/server/java-documentation.md",
  "docs/engineering/server/assets/UnitTestTemplate.java",
  "docs/engineering/server/assets/IntegrationTestTemplate.java",
];

test("only approved project skills are tracked", () => {
  assert.deepEqual(
    files.filter((path) => /^\.agents\/skills\/.*\/SKILL\.md$/.test(path)).sort(),
    [writer, componentWriter, e2eWriter, architectureWriter, issueAuditor, dependencyUpgrader, openPencil].sort(),
  );
  for (const path of required) {
    assert.ok(files.includes(path), "Missing policy owner: " + path);
  }
});

test("Claude Code shares the canonical project skills directory", () => {
  assert.ok(!files.includes("CLAUDE.md"), "Use native AGENTS.md discovery");
  const alias = ".claude/skills";
  assert.equal(readlinkSync(resolve(root, alias)), "../.agents/skills");
  assert.ok(files.includes(alias));
  assert.ok(!files.some((path) => path.startsWith(alias + "/")));
  for (const path of files.filter((path) => /^\.agents\/skills\/.*\/SKILL\.md$/.test(path))) {
    assert.equal(read(path.replace(".agents/skills", alias)), read(path));
  }
});

test("Claude knowledge routing stays scoped and points to existing repository knowledge", () => {
  for (const name of ["product", "client", "server", "testing", "delivery"]) {
    const path = ".claude/rules/" + name + ".md";
    assert.ok(files.includes(path), "Missing knowledge route: " + path);
    const content = read(path);
    assert.match(content, /^---\npaths:\n(?:  - "[^"\n]+"\n)+---\n/);
    for (const [, target] of content.matchAll(/\x60([^\x60\n]+\.md)\x60/g)) {
      assert.ok(existsSync(resolve(root, target)), path + " points to missing knowledge: " + target);
    }
  }
});

test("product authoring has one routed template", () => {
  const knowledge = read("docs/engineering/README.md");
  assert.ok(read("docs/index.md").includes("../" + writer));
  assert.ok(read(writer).includes("references/template.md"));
  assert.ok(read(template).includes("### TICKET-FR-0001"));
  assert.ok(!knowledge.includes("### TICKET-FR-0001"));
});

test("component authoring has a discoverable skill and visual-first template", () => {
  assert.ok(read("docs/index.md").includes("../" + componentWriter));
  assert.ok(read(componentWriter).includes("references/template.md"));
  assert.ok(read(componentWriter).includes("references/example.md"));
  assert.ok(read(componentTemplate).includes("## Visual Anatomy"));
  assert.ok(read(componentTemplate).includes("## Dimensions and Layout"));
  assert.ok(read(componentTemplate).includes("## Accessibility"));
  assert.ok(read(componentTemplate).includes("## Props"));
  assert.ok(read(componentTemplate).includes("## Architecture"));
});

test("agents are routed to independent Quality Control that knows its method", () => {
  assert.ok(read("AGENTS.md").includes(qualityControlStandard));
  assert.ok(read(qualityControlStandard).includes(qualityControlAgent));
  assert.ok(read(qualityControlAgent).includes("independent-quality-control.md#design-the-cases"));
  assert.match(read(".github/pull_request_template.md"), /^## Quality Control$/m);
});

test("every product specification has test cases, and every file of test cases names one", () => {
  const inDirectory = (directory, extension) =>
    files.filter((path) => dirname(path) === directory && path.endsWith(extension) && !path.endsWith("/README.md"));
  const named = inDirectory("testing/cases", ".feature").map(
    (path) => /^ {2}Requirements: (docs\/product\/[a-z-]+\.md)\./m.exec(read(path))?.[1] ?? path,
  );
  assert.deepEqual([...new Set(named)].sort(), inDirectory("docs/product", ".md").sort());
});

test("architecture authoring has a discoverable skill, template and evaluation scenarios", () => {
  assert.ok(read("docs/index.md").includes("../" + architectureWriter));
  assert.ok(read(architectureWriter).includes("references/template.md"));
  assert.ok(read(architectureWriter).includes("references/example.md"));
  assert.ok(read(architectureWriter).includes("references/evaluation.md"));
  assert.ok(read(architectureTemplate).includes("## Boundaries"));
  assert.ok(read(architectureTemplate).includes("## Runtime behavior"));
  assert.ok(read(architectureTemplate).includes("## Design decisions"));
});

// A raw semicolon in sequence text is parsed as a statement separator.
function assertSequenceTextSafe(markdown) {
  for (const [, diagram] of markdown.matchAll(/^\x60{3}mermaid[ \t]*\r?\n([\s\S]*?)^\x60{3}[ \t]*$/gm)) {
    if (!diagram.trimStart().startsWith("sequenceDiagram")) continue;
    for (const line of diagram.split(/\r?\n/)) {
      const text = line.match(
        /^\s*(?:Note\s+(?:over|left of|right of)\s+[^:]+|[^:]+(?:->>|-->>|->|-->|-x|--x|-\)|--\))[^:]*):\s*(.*)$/i,
      )?.[1];
      if (text === undefined) continue;
      assert.ok(
        !text.replace(/#(?:\d+|[A-Za-z]+);/g, "").includes(";"),
        "Raw semicolon in Mermaid sequence text: " + line,
      );
    }
  }
}

test("architecture sequence diagrams avoid raw semicolons in messages and notes", () => {
  const fence = "\x60\x60\x60";
  const fixture = (line) => [fence + "mermaid", "sequenceDiagram", line, fence].join("\n");
  assert.throws(
    () => assertSequenceTextSafe(fixture("Note over A,B: Worker survives; writes may settle")),
    /Raw semicolon/,
  );
  assert.throws(() => assertSequenceTextSafe(fixture("A->>B: One; two")), /Raw semicolon/);
  assert.doesNotThrow(() => assertSequenceTextSafe(fixture("Note over A,B: One#59; two")));
  assert.doesNotThrow(() => assertSequenceTextSafe(fixture("A->>B: One and two")));
  for (const path of [architectureExample, "docs/architecture/kernel-based-modular-architecture.md"]) {
    assertSequenceTextSafe(read(path));
  }
});

test("active instructions and workflows do not route to retired skills", () => {
  const retired = [
    "adversarial-self-review",
    "engineering-knowledge",
    "github-pr-ci-workflow",
    "github-connector-large-refactors",
    "github-actions-formatting-patch-artifact",
    "github-actions-gradle-log-artifact",
    "github-actions-openapi-snapshot-artifact",
    "github-actions-qodana-results-artifact",
    "spring-boot-testing",
    "java-javadoc",
    "test-case-writer",
  ];
  const tick = String.fromCharCode(96);
  const active = files.filter(
    (path) =>
      path !== ".github/policy/policy.test.mjs" &&
      !path.startsWith("docs/archive/") &&
      /(?:\.md|\.ya?ml|\.mjs)$/.test(path),
  );
  for (const path of active) {
    const content = read(path);
    for (const name of retired) {
      assert.ok(!content.includes(".agents/skills/" + name + "/"), path + " links to retired skill " + name);
      assert.ok(!content.includes(tick + name + tick), path + " invokes retired skill " + name);
    }
  }
});

test("active Markdown links resolve to existing files, directories and sections", () => {
  for (const path of files.filter((name) => name.endsWith(".md") && !name.startsWith("docs/archive/"))) {
    const content = read(path);
    for (const match of content.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = match[1];
      if (/^(?:https?:|mailto:)/.test(target)) continue;
      const [localPath, anchor] = target.split("#");
      const destination = localPath ? resolve(root, dirname(path), localPath) : resolve(root, path);
      assert.ok(existsSync(destination), path + " has broken link: " + target);
      if (anchor && destination.endsWith(".md")) verifySection(destination, anchor);
    }
  }
});

test("product requirements are integrated into the existing knowledge index", () => {
  const index = read("docs/index.md");
  const product = files.filter((path) => path.startsWith("docs/product/") && path.endsWith(".md"));
  assert.ok(product.length > 0, "No local product requirements");
  const ids = new Set();
  for (const path of product) {
    assert.ok(index.includes("(" + path.slice("docs/".length) + ")"), "Unindexed product owner: " + path);
    for (const match of read(path).matchAll(/^### ([A-Z]+(?:-[A-Z]+)*-(?:BR|FR|UI|AC)-\d{4}) — /gm)) {
      assert.ok(!ids.has(match[1]), "Duplicate requirement: " + match[1]);
      ids.add(match[1]);
    }
  }
  assert.ok(
    [...ids].some((id) => id.includes("-UI-")),
    "No screen requirements",
  );
  for (const path of [
    "AGENTS.md",
    "server/AGENTS.md",
    "docs/index.md",
    ".github/pull_request_template.md",
    "docs/architecture/repository-navigation.md",
  ]) {
    const text = read(path);
    assert.ok(
      !text.includes(["github.com/taskmigo", "specification"].join("/")),
      path + " depends on the retired specification repository",
    );
    assert.doesNotMatch(text, /MUST link to a SPECIFIC RELEASE TAG|specific release-tag link/i);
  }
});

test("CI runbook identifies the artifacts emitted by the actual workflows", () => {
  const runbook = ["formatting", "gradle", "openapi", "qodana"]
    .map((name) => read("docs/runbooks/ci/" + name + ".md"))
    .join("\n");
  for (const [workflow, artifact] of [
    ["formatting", "formatting-patch"],
    ["server", "server-build-log-"],
    ["server", "generated-openapi-"],
    ["qodana", "qodana-results-"],
  ]) {
    assert.ok(read(".github/workflows/" + workflow + ".yaml").includes(artifact));
    assert.ok(runbook.includes(artifact));
  }
  assert.match(runbook, /qodana-results\.json/);
  assert.match(read("docs/runbooks/ci/qodana.md"), /primary file-based diagnostic source/);
  assert.ok(read(".github/workflows/server.yaml").includes("docs/runbooks/ci/README.md#openapi-snapshot-artifact"));
});

// Incidents #20 and #429: analysis state and Gradle dependencies have independent lifecycles.
function assertColdQodanaScan(workflow) {
  const scans = workflow
    .split(/^      - name: /m)
    .filter((step) => /^        uses: JetBrains\/qodana-action@/m.test(step));
  assert.equal(scans.length, 1, "Expected exactly one Qodana scan step");
  const settings = scans[0].match(/^          use-caches:.*$/gm) ?? [];
  assert.deepEqual(settings, ["          use-caches: false"], "Qodana analysis caching must be explicitly disabled");
}

test("Qodana cannot silently restore incompatible analysis state", () => {
  assertColdQodanaScan(read(".github/workflows/qodana.yaml"));
});

test("the Qodana regression guard rejects enabled, omitted and commented settings", () => {
  const workflow = read(".github/workflows/qodana.yaml");
  for (const replacement of ["          use-caches: true", "", "          # use-caches: false"]) {
    const unsafe = workflow.replace(/^          use-caches: false$/m, replacement);
    assert.notEqual(unsafe, workflow);
    assert.throws(() => assertColdQodanaScan(unsafe), /Qodana analysis caching must be explicitly disabled/);
  }
});

function verifyTaskRoute(target) {
  const [path, anchor] = target.split("#");
  const destination = resolve(root, "docs", path);
  assert.ok(existsSync(destination), "Missing task destination: " + target);
  if (anchor) verifySection(destination, anchor);
}

function verifySection(destination, anchor) {
  const content = read(destination);
  const headings = Array.from(content.matchAll(/^#{1,6} (.+)$/gm), ([, title]) =>
    title
      .toLowerCase()
      .replace(/[^\w -]/g, "")
      .replaceAll(" ", "-"),
  );
  assert.ok(headings.includes(anchor), "Missing task destination: " + destination + "#" + anchor);
}

test("task routes reach their owner and referenced section", () => {
  const table = read("docs/index.md").split("## Find guidance by task or symptom")[1].split("## ")[0];
  const routes = Array.from(table.matchAll(/\[Guide\]\(([^)]+)\)/g), ([, target]) => target);
  assert.equal(routes.length, 8);
  routes.forEach(verifyTaskRoute);
  assert.throws(() => verifyTaskRoute("runbooks/ci/evidence.md#missing-section"), /Missing task destination/);
});

test("repository cleanup has one workflow entry point", () => {
  const workflows = files.filter((path) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(path));
  const cleanup = workflows.filter((path) => /cleanup/i.test(path) || /remove-action-history/i.test(path));
  assert.deepEqual(cleanup, [".github/workflows/cleanup.yaml"]);
});

// A file name says which layer a test belongs to, so that one layer can be run or searched by name.
test("every test file names its layer", () => {
  // The client names follow client/vitest.config.ts, so no accepted file is left out of every run.
  const rules = [
    [
      /^client\/.+\.(test|spec)\.tsx?$/,
      /(\.unit\.test\.tsx?|\.integration\.test\.ts|^client\/(packages|hosts)\/[^/]+\/src\/.+\.browser\.test\.tsx)$/,
    ],
    [/^e2e\/tests\/.+\.(test|spec)\.tsx?$/, /\.e2e\.spec\.ts$/],
    [
      /^visual\/.+\.(test|spec)\.(tsx?|mjs)$/,
      // Outside `screens/` are the tests of the tooling, where `pnpm test` finds them, and the comparison itself.
      /^visual\/(screens\/.+\.visual\.spec|(backend|capture|review)\/.+\.test|review\/compare\.spec)\.ts$/,
    ],
    [/^server\/.+\/src\/(test|rejected)\/.+(Test|Tests|IT)\.java$/, /(Unit|Integration)Test\.java$/],
  ];
  const misnamed = files.filter((path) => rules.some(([owns, name]) => owns.test(path) && !name.test(path)));
  assert.deepEqual(misnamed, []);
});

// The Designer relies on one command for the running application, so the command must exist.
test("the Designer inspects the application with the repository command", () => {
  assert.match(read(".claude/agents/designer.md"), /`pnpm --dir visual run inspect`/);
  assert.equal(JSON.parse(read("visual/package.json")).scripts.inspect, "node inspect/run.ts");
});

// The Designer browses the served application with Playwright MCP, so it needs the tools and the command that serves it.
test("the Designer can browse the served application", () => {
  const role = read(".claude/agents/designer.md");
  const tools = role.match(/^tools: (.+)$/m)[1].split(", ");
  assert.ok(tools.includes("mcp__playwright__browser_navigate"));
  assert.ok(tools.includes("mcp__playwright__browser_snapshot"));
  // No mode needs it, so the role gets no tool that runs arbitrary code in the browser process.
  assert.ok(!tools.includes("mcp__playwright__browser_run_code_unsafe"));
  assert.match(role, /`pnpm --dir visual run inspect --serve`/);
  // With a saved browser profile, clicks on the served application do nothing and still report success.
  assert.ok(JSON.parse(read(".mcp.json")).mcpServers.playwright.args.includes("--isolated"));
});

// The Designer must remain discoverable from the contribution policy and knowledge index.
test("design work is routed to the one Designer role", () => {
  assert.match(read(".claude/agents/designer.md"), /name: designer/);
  assert.ok(!existsSync(resolve(root, ".claude/agents/ux.md")));
  assert.match(read("AGENTS.md"), /\.claude\/agents\/designer\.md/);
  assert.match(read("CONTRIBUTING.md"), /\.claude\/agents\/designer\.md/);
  assert.match(read("docs/index.md"), /\.claude\/agents\/designer\.md/);
  assert.match(read(".github/pull_request_template.md"), /## Design/);
});

// Security review must remain discoverable and its evidence visible to reviewers.
test("independent security review is routed through the repository guidance", () => {
  assert.match(read(".claude/agents/security-reviewer.md"), /name: security-reviewer/);
  assert.match(read("AGENTS.md"), /\.claude\/agents\/security-reviewer\.md/);
  assert.match(read("CONTRIBUTING.md"), /\.claude\/agents\/security-reviewer\.md/);
  assert.match(read("docs/index.md"), /\.claude\/agents\/security-reviewer\.md/);
  assert.match(read(".github/pull_request_template.md"), /independent Security Reviewer verdict/);
});

// #885: the native restrictions of the reviewers. None lists `Agent`, so none can use it to start another reviewer.
test("reviewer roles keep their names, tools and permission modes, inherit model and effort and keep no memory", () => {
  const roles = {
    "software-architect": { tools: "Read, Grep, Glob, Bash", permissionMode: "plan" },
    "security-reviewer": { tools: "Read, Grep, Glob, Bash" },
    "quality-control": { tools: "Read, Grep, Glob, Bash, Edit, Write" },
  };
  for (const [name, { tools, permissionMode }] of Object.entries(roles)) {
    const frontmatter = read(".claude/agents/" + name + ".md").split("\n---\n")[0];
    assert.match(frontmatter, new RegExp("^name: " + name + "$", "m"), name);
    assert.match(frontmatter, new RegExp("^tools: " + tools + "$", "m"), name);
    assert.match(frontmatter, /^model: inherit$/m, name);
    assert.doesNotMatch(frontmatter, /^(effort|maxTurns|memory|background|hooks|mcpServers):/m, name);
    assert.equal(/^permissionMode: (.+)$/m.exec(frontmatter)?.[1], permissionMode, name);
  }
});
