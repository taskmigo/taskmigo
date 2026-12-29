import type { Reporter, TestModule, TestSpecification } from "vitest/node";

/**
 * #781: The `agent` reporter prints nothing until a run ends, so the log of a run that hangs and is stopped names no
 * file. This one writes each file that finishes and, while the run lasts, repeats the files that have not. It writes as
 * the run goes: a stopped step need not send the run any signal.
 */
export default class StalledFilesReporter implements Reporter {
  readonly #intervalMs: number;
  /** When each file that has not finished was queued, which is before it loads. */
  readonly #unfinished = new Map<string, { file: string; since: number }>();
  #changedAt = 0;
  #timer: NodeJS.Timeout | undefined;

  constructor({ intervalMs = 60_000 }: { intervalMs?: number } = {}) {
    this.#intervalMs = intervalMs;
  }

  onTestRunStart(specifications: readonly TestSpecification[]): void {
    const projects = [...new Set(specifications.map(({ project }) => project.name))];
    write(`started: ${specifications.length} in ${projects.join(", ")}`);
    this.#unfinished.clear();
    this.#changedAt = Date.now();
    clearInterval(this.#timer);
    this.#timer = setInterval(() => this.#report(), this.#intervalMs).unref();
  }

  onTestModuleQueued(module: TestModule): void {
    this.#changedAt = Date.now();
    this.#unfinished.set(module.id, { file: fileOf(module), since: this.#changedAt });
  }

  onTestModuleEnd(module: TestModule): void {
    this.#changedAt = Date.now();
    this.#unfinished.delete(module.id);
    write(`finished: ${fileOf(module)}`);
  }

  onTestRunEnd(): void {
    clearInterval(this.#timer);
  }

  #report(): void {
    const now = Date.now();
    const late = [...this.#unfinished.values()].filter(({ since }) => now - since >= this.#intervalMs);
    if (late.length > 0) {
      write("not finished:");
      for (const { file, since } of late) {
        write(`running for ${Math.round((now - since) / 1000)} s: ${file}`);
      }
    } else if (this.#unfinished.size === 0 && now - this.#changedAt >= this.#intervalMs) {
      // A browser that stops before it takes a file.
      write(`no file is running, for ${Math.round((now - this.#changedAt) / 1000)} s`);
    }
  }
}

function fileOf(module: TestModule): string {
  return `[${module.project.name}] ${module.relativeModuleId}`;
}

function write(line: string): void {
  process.stdout.write(`[test files] ${line}\n`);
}
