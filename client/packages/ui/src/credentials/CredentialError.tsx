import { Alert, AlertDescription } from "@taskmigo/shadcn/alert";
import { useUiLabels } from "../labels/UiLabels";

/** Do not expose authentication failure details or indicate whether a username exists. */
export function CredentialError() {
  const labels = useUiLabels().credentials;

  return (
    <Alert variant="destructive">
      <AlertDescription>{labels.failed}</AlertDescription>
    </Alert>
  );
}
