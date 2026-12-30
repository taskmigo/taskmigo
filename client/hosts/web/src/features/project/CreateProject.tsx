"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { useSDK } from "@taskmigo/sdk-react";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { Choice } from "#/features/identity/AssignmentPicker.tsx";
import { AdministratorsField } from "#/features/organization/AdministratorsField.tsx";
import { keyFromName, validKey } from "#/features/organization/organization-model.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { projectFailure } from "./project-failure.ts";
import { useChangeProject, useProjects } from "./project-queries.ts";
import { ProjectDialog } from "./ProjectDialog.tsx";

interface NewProject {
  name: string;
  key: string;
  administrators: readonly Choice[];
}

const check = ({ value }: { value: NewProject }) =>
  value.name.trim() && validKey(value.key) && value.administrators.length > 0 ? undefined : "invalid";

/** The creator is suggested as the administrator, because nobody else gets access by creating a Project. */
export function CreateProject({
  organizationId,
  creator,
  mayListPeople,
  dialog,
}: {
  organizationId: string;
  creator: Choice | undefined;
  /** The viewer may pick administrators from the People of the Instance. */
  mayListPeople: boolean;
  dialog: DialogControl;
}) {
  const t = useTranslations("projects.form");
  const id = useId();
  const { data: projects } = useProjects(organizationId);
  // The key follows the name until the user writes one.
  const [ownKey, setOwnKey] = useState(false);

  const mutation = useChangeProject(async (sdk, { name, key, administrators }: NewProject) =>
    unwrapSdkResult(
      await sdk.projects.create({
        name,
        key,
        administratorIds: administrators.map((person) => person.id),
        accessScope: { organizationId },
      }),
    ),
  );

  const sdk = useSDK();

  const findAdministrator = async (username: string) => {
    const found = unwrapSdkResult(
      await sdk.organizationPeople.lookup({ username, accessScope: { organizationId } }),
    ).data;

    return { id: found.userId, code: "", displayName: found.displayName };
  };

  const form = useForm({
    defaultValues: { name: "", key: "", administrators: creator ? [creator] : [] } as NewProject,
    validators: { onMount: check, onChange: check },
    listeners: { onChange: () => dialog.clearError() },
    onSubmit: async ({ value }) =>
      dialog.run(async () => {
        await mutation.mutateAsync(value);
        dialog.close();
      }),
  });

  const { canSubmit, values } = useSelector(form.store, ({ canSubmit: ready, values: entered }) => ({
    canSubmit: ready,
    values: entered,
  }));

  return (
    <ProjectDialog
      action="create"
      name={values.name}
      form={form}
      failure={dialog.error ? projectFailure(dialog.error, "create", projects, { key: values.key }) : undefined}
      canSubmit={canSubmit}
      dialog={dialog}
    >
      <form.Field name="name">
        {(field) => (
          <div className="min-w-0 space-y-2">
            <Label htmlFor={id + "-name"}>{t("name")}</Label>
            <FormInput
              id={id + "-name"}
              required
              autoComplete="off"
              disabled={dialog.pending}
              value={field.state.value}
              onChange={(event) => {
                field.handleChange(event.target.value);
                if (!ownKey) {
                  form.setFieldValue("key", keyFromName(event.target.value));
                }
              }}
            />
          </div>
        )}
      </form.Field>
      <form.Field name="key">
        {(field) => (
          <div className="min-w-0 space-y-2">
            <Label htmlFor={id + "-key"}>{t("key")}</Label>
            <FormInput
              id={id + "-key"}
              required
              maxLength={100}
              spellCheck={false}
              autoComplete="off"
              className="font-mono"
              aria-describedby={id + "-key-help"}
              disabled={dialog.pending}
              value={field.state.value}
              onChange={(event) => {
                setOwnKey(true);
                field.handleChange(event.target.value);
              }}
            />
            <p id={id + "-key-help"} className="text-sm text-muted-foreground">
              {t("keyHelp")}
            </p>
          </div>
        )}
      </form.Field>
      <form.Field name="administrators">
        {(field) => (
          <AdministratorsField
            messages="projects.form"
            find={mayListPeople ? undefined : findAdministrator}
            value={field.state.value}
            disabled={dialog.pending}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </ProjectDialog>
  );
}
