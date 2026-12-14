export interface LoginContext {
  loginFailed: boolean;
  csrf?: { parameterName: string; token: string };
}

/** Read the server-owned security context rendered into the application shell. */
export function readLoginContext(root: HTMLElement): LoginContext {
  const token = document.querySelector<HTMLMetaElement>('meta[name="_csrf"]')?.content;
  const parameterName = document.querySelector<HTMLMetaElement>('meta[name="_csrf_parameter"]')?.content;
  const loginFailed = root.dataset["loginFailed"] === "true";

  return { loginFailed, ...(token && parameterName ? { csrf: { parameterName, token } } : {}) };
}
