import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";

const webPort = 3100;
const loginPort = 5199;
const timeoutMilliseconds = 120_000;

/** Reads KEY=value lines from the documented example configuration. */
const readEnvironment = async (url) => {
  const environment = {};
  const text = await readFile(url, "utf8");

  for (const line of text.split("\n")) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) {
      environment[match[1]] = match[2].replace(/^"(.*)"$/, "$1");
    }
  }

  return environment;
};

const start = (arguments_, environment) => {
  const child = spawn("pnpm", arguments_, {
    detached: true,
    env: { ...process.env, ...environment },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const output = [];

  child.stdout.on("data", (chunk) => output.push(chunk));
  child.stderr.on("data", (chunk) => output.push(chunk));

  return { child, output: () => Buffer.concat(output).toString("utf8") };
};

const stop = ({ child }) => {
  if (child.exitCode === null) {
    process.kill(-child.pid, "SIGTERM");
  }
};

/** Returns the HTTP status, or 0 while the server is not accepting connections yet. */
const fetchStatus = async (url) => {
  try {
    const response = await fetch(url, { redirect: "manual" });

    return response.status;
  } catch {
    return 0;
  }
};

const waitFor = async (name, url, server) => {
  const deadline = Date.now() + timeoutMilliseconds;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) {
      throw new Error(`${name} exited early with ${server.child.exitCode}.\n${server.output()}`);
    }
    const status = await fetchStatus(url);

    if (status === 200) {
      return;
    }

    if (status >= 500) {
      throw new Error(`${name} answered ${status} at ${url}.\n${server.output()}`);
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${name} did not answer 200 at ${url} within ${timeoutMilliseconds} ms.\n${server.output()}`);
};

// `pnpm dev` must work from the documented example configuration alone.
const environment = await readEnvironment(new URL("../hosts/web/.env.example", import.meta.url));

const web = start(["dev"], {
  ...environment,
  PORT: String(webPort),
  TM_BROWSER_HOST_NAME: `http://localhost:${webPort}`,
});

const login = start(["--filter", "@taskmigo/authorization", "dev", "--port", String(loginPort), "--strictPort"], {});

try {
  await Promise.all([
    waitFor("Web dev server", `http://localhost:${webPort}/`, web),
    waitFor("Authorization dev server", `http://localhost:${loginPort}/login/`, login),
  ]);

  console.log("pnpm dev serves the Web and authorization applications.");
} finally {
  stop(web);
  stop(login);
}
