export interface TaskmigoCredentials {
  username: string;
  password: string;
}

export interface TaskmigoConfig {
  appUrl: URL;
  authorizationOrigin: string;
  credentials: TaskmigoCredentials;
}

export interface ClusterConfig {
  context: string;
  namespace: string;
  release: string;
}

const requiredEnvironment = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

export const taskmigoConfigFromEnvironment = (): TaskmigoConfig => ({
  appUrl: new URL(requiredEnvironment("E2E_BASE_URL")),
  authorizationOrigin: new URL(requiredEnvironment("E2E_AUTH_ORIGIN")).origin,
  credentials: {
    username: requiredEnvironment("E2E_USERNAME"),
    password: requiredEnvironment("E2E_PASSWORD"),
  },
});

/** Returns nothing when the tested deployment is not on a cluster that the tests may change. */
export const clusterConfigFromEnvironment = (): ClusterConfig | undefined => {
  const context = process.env["E2E_KUBE_CONTEXT"];
  const namespace = process.env["E2E_KUBE_NAMESPACE"];

  return context && namespace
    ? { context, namespace, release: process.env["E2E_KUBE_RELEASE"] ?? "taskmigo" }
    : undefined;
};
