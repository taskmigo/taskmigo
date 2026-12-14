import { Alert, AlertDescription } from "@taskmigo/shadcn/alert";

/** Do not expose authentication failure details or indicate whether a username exists. */
export function CredentialError() {
  return (
    <Alert variant="destructive">
      <AlertDescription>Unable to sign in. Check your username and password and try again.</AlertDescription>
    </Alert>
  );
}
