"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { useUnsavedChanges } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { emptyValues } from "./access-resource-form.ts";
import { useAccessPlace, useAccessResourcePaths } from "./access-place.ts";
import { useCreateAccessResource } from "./access-resource-queries.ts";
import type { AccessResourceKind } from "./access-resource.ts";
import { AccessResourceForm } from "./AccessResourceForm.tsx";

export function CreateAccessResource({ kind }: { kind: AccessResourceKind }) {
  const t = useTranslations("accessResources");
  const router = useRouter();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const { release } = useUnsavedChanges();
  const mutation = useCreateAccessResource(kind);
  // Stays set after success, until the list opens.
  const saving = mutation.isPending || mutation.isSuccess;
  const { list } = useAccessResourcePaths(kind);
  const { readOnly } = useAccessPlace();
  // What was entered when the Organization was archived stays on the page.
  const [edited, setEdited] = useState(false);
  const status = mutation.error instanceof SdkRequestError ? mutation.error.status : undefined;

  // What the user can correct; any other failure keeps the general text.
  const messages: Record<number, string> = {
    400: t("saveInvalid"),
    403: t("saveRefused"),
    409: t(`${kind}.codeTaken`),
  };

  // An expired session redirects to sign-in instead of showing an error.
  const failure =
    mutation.isError && status !== 401
      ? {
          title: t(`${kind}.createFailed`),
          description: errorText(mutation.error, status === undefined ? undefined : messages[status]),
        }
      : undefined;

  if (readOnly && !edited) {
    return (
      <Alert>
        <AlertTitle>{t("readOnlyNote")}</AlertTitle>
      </Alert>
    );
  }

  return (
    <AccessResourceForm
      kind={kind}
      original={emptyValues}
      title={t(`${kind}.add`)}
      subtitle={t(`${kind}.addNote`)}
      submitLabel={saving ? t("adding") : t(`${kind}.add`)}
      cancelHref={list}
      pending={saving}
      failure={failure}
      blocked={readOnly ? t("readOnlyNote") : undefined}
      onChange={() => {
        setEdited(true);
        mutation.reset();
      }}
      onSubmit={(values) =>
        mutation.mutate(values, {
          onSuccess: () => {
            release();
            router.push(list);
          },
          onError: (error) => recoverSession(error),
        })
      }
    />
  );
}
