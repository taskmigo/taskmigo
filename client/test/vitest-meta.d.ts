import "vitest";
import type { TagName } from "./tags";

declare module "vitest" {
  /** A test declares only the tags of ./tags.ts. */
  interface TestTags {
    tags: TagName;
  }

  interface TaskMeta {
    /** Active Product Specification IDs this test verifies, e.g. `["TICKET-FIELD-BR-0002"]`. */
    requirement?: string[];
    /** Test Case references this test implements, `<ID>:<fingerprint>`, e.g. `["TICKETS-TC-0001:k7P2mX9a"]`. */
    testcase?: string[];
  }

  interface ProvidedContext {
    /** Host port of the Redis server that the `integration` test project starts. */
    redisPort: number;
    readOnlyRedisPort: number;
  }
}
