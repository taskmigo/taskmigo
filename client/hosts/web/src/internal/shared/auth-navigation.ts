export const defaultAuthenticatedPath = "/overview";
export const returnToHeader = "x-taskmigo-return-to";
export const signInPath = (returnTo: string = defaultAuthenticatedPath) =>
  "/api/auth/login?returnTo=" + encodeURIComponent(returnTo);
