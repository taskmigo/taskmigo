"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { useUnsavedChanges } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { ConfirmPersonChanges } from "../ConfirmPersonChanges.tsx";
import type { AccessResourceValues } from "./access-resource-form.ts";
import { useAccessPlace, useAccessResourcePaths } from "./access-place.ts";
import { useAccessResource, useUpdateAccessResource } from "./access-resource-queries.ts";
import { accessAssignments, type AccessResource, type AccessResourceKind } from "./access-resource.ts";
import { AccessResourceForm, hasChanges } from "./AccessResourceForm.tsx";
import { AccessResourceBoundary, type RenderTitle } from "./AccessResourceParts.tsx";
import { useAssignmentLabels } from "./use-assignment-labels.ts";

function Editor({
  kind,
  id,
  data,
  blocked,
  onEdit,
}: {
  kind: AccessResourceKind;
  id: string;
  data: AccessResource;
  blocked?: string | undefined;
  onEdit: () => void;
}) {
  const t = useTranslations("accessResources");
  const labels = useAssignmentLabels(kind);
  const router = useRouter();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const { release } = useUnsavedChanges();
  const { open } = useDialogs();

  // The values the form opened with, so a refetch in the background never changes what counts as an edit.
  const [original] = useState<AccessResourceValues>(() => ({
    displayName: data.displayName,
    code: data.code,
    description: data.description,
    ...data.assigned,
  }));

  const update = useUpdateAccessResource(kind, id, original);
  const assignments = accessAssignments[kind];
  const { detail } = useAccessResourcePaths(kind);

  const done = () => {
    release();
    router.push(detail(id));
  };

  const status = update.error instanceof SdkRequestError ? update.error.status : undefined;
  const unavailable = t(`${kind}.saveUnavailable`);

  const messages: Record<number, string> = {
    400: t("saveInvalid"),
    403: t("saveRefused"),
    404: unavailable,
    409: unavailable,
  };

  const failure =
    update.isError && status !== 401
      ? { title: errorText(update.error, (status && messages[status]) || t("saveFailed")) ?? t("saveFailed") }
      : undefined;

  /** Lists every change before it is saved. A failure shows in the form. */
  function review(values: AccessResourceValues) {
    const profile = (["displayName", "description"] as const)
      .map((field) => ({
        label: t(field === "displayName" ? "name" : "description"),
        from: original[field],
        to: values[field].trim(),
      }))
      .filter(({ from, to }) => from !== to);

    const access = assignments.map((assignment) => ({
      title: labels(assignment).name,
      removed: original[assignment].filter((item) => !values[assignment].some((other) => other.id === item.id)),
      added: values[assignment].filter((item) => !original[assignment].some((other) => other.id === item.id)),
    }));

    const retained = new Set([...values.groups, ...values.roles].map((item) => item.id));
    const assignedNow = new Set(assignments.flatMap((assignment) => values[assignment].map((item) => item.id)));

    const lost = assignments
      .flatMap((assignment) => data.inherited[assignment])
      .filter((item) => !assignedNow.has(item.id) && !item.via.some((source) => retained.has(source.id)));

    void open(ConfirmPersonChanges, {
      name: data.displayName,
      profileTitle: t("details"),
      profile,
      access,
      lost,
      onConfirm: async () => {
        try {
          // The callback is skipped when the user has left meanwhile.
          await update.mutateAsync(values, { onSuccess: done });
        } catch (error) {
          recoverSession(error);
        }
      },
    });
  }

  return (
    <AccessResourceForm
      kind={kind}
      original={original}
      editing={{ id, inherited: data.inherited }}
      title={t("editTitle", { name: data.displayName })}
      subtitle={<span className="font-mono">{data.code}</span>}
      submitLabel={t("save")}
      cancelHref={detail(id)}
      pending={update.isPending || update.isSuccess}
      failure={failure}
      blocked={blocked}
      onChange={() => {
        onEdit();
        update.reset();
      }}
      onSubmit={(values) => {
        if (!hasChanges(original, values)) {
          done();

          return;
        }
        review(values);
      }}
    />
  );
}

/** Edits a Group or Role. Its code is fixed, and one installed with the product cannot be edited at all. */
export function EditAccessResource({
  kind,
  id,
  renderTitle,
}: {
  kind: AccessResourceKind;
  id: string;
  renderTitle?: RenderTitle;
}) {
  const t = useTranslations("accessResources");
  const resource = useAccessResource(kind, id);
  const { readOnly } = useAccessPlace();
  // What was entered when the Organization was archived stays on the page.
  const [edited, setEdited] = useState(false);

  return (
    <AccessResourceBoundary kind={kind} resource={resource} renderTitle={renderTitle}>
      {(data) =>
        data.managed || (readOnly && !edited) ? (
          <Alert>
            <AlertTitle>{data.displayName}</AlertTitle>
            <AlertDescription>{t(data.managed ? "managedNote" : "readOnlyNote")}</AlertDescription>
          </Alert>
        ) : (
          <Editor
            kind={kind}
            id={id}
            data={data}
            blocked={readOnly ? t("readOnlyNote") : undefined}
            onEdit={() => setEdited(true)}
          />
        )
      }
    </AccessResourceBoundary>
  );
}
