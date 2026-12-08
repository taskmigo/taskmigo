import { Alert, AlertDescription } from "@taskmigo/shadcn/alert";
import { Button } from "@taskmigo/shadcn/button";
import { Input } from "@taskmigo/shadcn/input";
import { Label } from "@taskmigo/shadcn/label";

interface CredentialFieldsProperties {
  disabled?: boolean;
}

/** Native form controls; the application owns the form action, credentials, and authentication. */
export function CredentialFields({ disabled = false }: CredentialFieldsProperties) {
  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="username">Username</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          placeholder="Your username"
          className="h-12"
          required
          disabled={disabled}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          className="h-12"
          required
          disabled={disabled}
        />
      </div>
      <Button type="submit" size="lg" className="mt-1 h-12" disabled={disabled}>
        Sign in
      </Button>
    </>
  );
}

/** Do not expose authentication failure details or indicate whether a username exists. */
export function CredentialError() {
  return (
    <Alert variant="destructive">
      <AlertDescription>Unable to sign in. Check your username and password and try again.</AlertDescription>
    </Alert>
  );
}
