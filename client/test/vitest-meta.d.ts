import "vitest";

declare module "vitest" {
  interface TaskMeta {
    /** Active Product Specification IDs this test verifies, e.g. `["TICKET-FIELD-BR-0002"]`. */
    requirement?: string[];
    /** GitHub issues (bugs) this test was written for, e.g. `["taskmigo/taskmigo#560"]`. */
    issue?: string[];
  }

  interface ProvidedContext {
    /** Host port of the Redis server that the `redis` test project starts. */
    redisPort: number;
    readOnlyRedisPort: number;
  }
}
