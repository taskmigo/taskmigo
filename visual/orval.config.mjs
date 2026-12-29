export default {
  taskmigo: {
    input: "../server/apps/web/src/main/resources/static/api/docs/openapi.yaml",
    output: {
      target: "./generated/client.ts",
      schemas: { path: "./generated/models.ts", mode: "single" },
      tsconfig: "./tsconfig.json",
      client: "fetch",
      operationManifest: { responsesByStatus: true },
      clean: true,
      override: { enumGenerationType: "union" },
    },
  },
};
