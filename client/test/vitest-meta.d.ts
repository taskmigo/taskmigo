import "vitest";

declare module "vitest" {
  interface TaskMeta {
    /** Active Product Specification IDs this test verifies, e.g. `["TICKET-FIELD-BR-0002"]`. */
    requirement?: string[];
    /** GitHub issues (bugs) this test was written for, e.g. `["taskmigo/taskmigo#560"]`. */
    issue?: string[];
    /** Test Case references this test implements, `<ID>:<fingerprint>`, e.g. `["TKT-001:k7P2mX9a"]`. */
    testcase?: string[];
  }

  interface ProvidedContext {
    /** Host port of the Redis server that the `integration` test project starts. */
    redisPort: number;
    readOnlyRedisPort: number;
  }
}
