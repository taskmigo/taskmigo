import { afterEach, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Testing Library unmounts by itself only when the hooks of Vitest are global.
if ("document" in globalThis) {
  const { cleanup } = await import("@testing-library/react");
  afterEach(cleanup);
}
