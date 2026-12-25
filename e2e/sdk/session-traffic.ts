import { setTimeout as delay } from "node:timers/promises";

import type { BrowserContext } from "@playwright/test";

const SESSION_PATH = "/api/auth/session";
const PATHS = [SESSION_PATH, "/api/bff/v0/me/settings", "/overview"];

/**
 * Sends many requests with the login of a browser. They bypass Playwright's request API, which would record each of
 * them in the trace and the report. Copying the cookie once is enough, because a renewal never changes it.
 */
export class SessionTraffic {
  private constructor(
    private readonly appUrl: URL,
    private readonly cookie: string,
  ) {}

  static async from(context: BrowserContext, appUrl: URL): Promise<SessionTraffic> {
    const cookies = await context.cookies(appUrl.href);

    return new SessionTraffic(appUrl, cookies.map(({ name, value }) => `${name}=${value}`).join("; "));
  }

  /** Sends requests for the session, the browser API and a page at the same moment and counts the answers. */
  async burst(count: number): Promise<Record<string, number>> {
    return tally(await Promise.all(Array.from({ length: count }, (_, index) => this.answer(PATHS[index % 3]!))));
  }

  /** Keeps sending requests until the work ends and counts the answers. */
  async during(work: () => Promise<void>): Promise<Record<string, number>> {
    const answers: string[] = [];
    let working = true;
    const visitors = Array.from({ length: 6 }, async (_, index) => {
      while (working) {
        answers.push(await this.answer(PATHS[index % 3]!));
        // The pods start on the same machine, so denser traffic would mostly slow down what the scenario waits for.
        await delay(100);
      }
    });
    try {
      await work();
    } finally {
      working = false;
      await Promise.all(visitors);
    }

    return tally(answers);
  }

  private async answer(path: string): Promise<string> {
    try {
      const response = await fetch(new URL(path, this.appUrl), {
        headers: { cookie: this.cookie },
        redirect: "manual",
        signal: AbortSignal.timeout(30_000),
      });
      const body = await response.text();
      if (response.headers.has("set-cookie")) return "changed the cookie";
      // A page that loses the session store while it renders asks the browser to request the same page again.
      if (response.headers.get("location") === path) return await this.answer(path);
      const signedOut = path === SESSION_PATH && response.ok && !JSON.parse(body).authenticated;

      return signedOut ? "signed out" : String(response.status);
    } catch {
      return "no answer";
    }
  }
}

function tally(answers: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const answer of answers) counts[answer] = (counts[answer] ?? 0) + 1;

  return counts;
}
