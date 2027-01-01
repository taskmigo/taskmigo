import * as fc from "fast-check";
import { vi } from "vitest";

vi.mock("server-only", () => ({}));

// A property test prints its seed and path when it fails. Set them to replay that run.
const { FAST_CHECK_SEED, FAST_CHECK_PATH } = process.env;
if (FAST_CHECK_SEED) {
  fc.configureGlobal({ seed: Number(FAST_CHECK_SEED), ...(FAST_CHECK_PATH ? { path: FAST_CHECK_PATH } : {}) });
}
