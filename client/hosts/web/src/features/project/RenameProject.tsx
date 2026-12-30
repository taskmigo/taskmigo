"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import type { Project } from "@taskmigo/protocol";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { projectFailure } from "./project-failure.ts";
import { useChangeProject } from "./project-queries.ts";
import { ProjectDialog } from "./ProjectDialog.tsx";

export function RenameProject({ project, dialog }: { project: Project; dialog: DialogControl }) {
  const t = useTranslations("projects.form");
  const id = useId();

  const mutation = useChangeProject(async (sdk, name: string) =>
    unwrapSdkResult(
      await sdk.projects.rename({ id: project.id, name, accessScope: { organizationId: project.organizationId } }),
    ),
  );

  const form = useForm({
    defaultValues: { name: project.name },
    validators: { onChange: ({ value }) => (value.name.trim() ? undefined : "blank") },
    listeners: { onChange: () => dialog.clearError() },
    onSubmit: async ({ value }) =>
      dialog.run(async () => {
        await mutation.mutateAsync(value.name);
        dialog.close();
      }),
  });

  const canSubmit = useSelector(form.store, (state) => state.canSubmit && !state.isDefaultValue);

  return (
    <ProjectDialog
      action="rename"
      name={project.name}
      form={form}
      failure={dialog.error ? projectFailure(dialog.error, "rename") : undefined}
      canSubmit={canSubmit}
      dialog={dialog}
    >
      <form.Field name="name">
        {(field) => (
          <div className="min-w-0 space-y-2">
            <Label htmlFor={id}>{t("name")}</Label>
            <FormInput
              id={id}
              required
              autoComplete="off"
              disabled={dialog.pending}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          </div>
        )}
      </form.Field>
    </ProjectDialog>
  );
}
