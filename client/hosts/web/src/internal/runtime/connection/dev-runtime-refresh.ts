import { globalSingleton } from "@taskmigo/foundation/runtime";

const RUNTIME_REVISION = Symbol.for("taskmigo.document.dev-runtime-revision");
const intervalMs = 1000;

interface RevisionState {
  revision: string | undefined;
  reloading: boolean;
}

export function watchRuntimeRevision(initialRevision: string | undefined) {
  const state = globalSingleton<RevisionState>(RUNTIME_REVISION, () => ({
    revision: initialRevision,
    reloading: false,
  }));

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  function observe(revision: string) {
    if (state.revision === undefined) {
      state.revision = revision;
    } else if (state.revision !== revision && !state.reloading) {
      state.reloading = true;
      globalThis.location.reload();
    }
  }

  async function check() {
    try {
      const response = await fetch("/api/dev/kernel-revision", {
        cache: "no-store",
        signal: controller.signal,
      });

      if (response.ok) {
        const revision = await response.text();
        if (!controller.signal.aborted && /^[a-f0-9]{64}$/.test(revision)) {
          observe(revision);
        }
      }
    } catch {
      // A development rebuild may briefly make the revision endpoint unavailable.
    }
    if (!controller.signal.aborted && !state.reloading) {
      timer = setTimeout(() => void check(), intervalMs);
    }
  }

  if (initialRevision !== undefined) {
    observe(initialRevision);
  }
  if (!state.reloading) {
    void check();
  }

  return () => {
    controller.abort();
    clearTimeout(timer);
  };
}
