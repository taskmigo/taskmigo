import { Input } from "@taskmigo/shadcn/input";
import { Label } from "@taskmigo/shadcn/label";

import { Button } from "../components/button";
import { useUiLabels } from "../labels/UiLabels";

interface CredentialFieldsProperties {
  disabled?: boolean;
}

/** Native form controls; the application owns the form action, credentials, and authentication. */
export function CredentialFields({ disabled = false }: CredentialFieldsProperties) {
  const labels = useUiLabels().credentials;

  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="username">{labels.username}</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          placeholder={labels.usernamePlaceholder}
          className="h-12"
          required
          disabled={disabled}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">{labels.password}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder={labels.passwordPlaceholder}
          className="h-12"
          required
          disabled={disabled}
        />
      </div>
      <Button type="submit" size="lg" className="mt-1 h-12" disabled={disabled}>
        {labels.signIn}
      </Button>
    </>
  );
}
