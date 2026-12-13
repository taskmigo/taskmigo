import { Input } from "@taskmigo/shadcn/input";
import { Label } from "@taskmigo/shadcn/label";

import { Button } from "../components/button";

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
          className="h-12 border-x-input-boundary focus-visible:ring-ring"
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
          className="h-12 border-x-input-boundary focus-visible:ring-ring"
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
