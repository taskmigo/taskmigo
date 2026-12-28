"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import type { Organization } from "@taskmigo/protocol";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { organizationFailure } from "./organization-model.ts";
import { useChangeOrganization } from "./organization-queries.ts";
import { OrganizationDialog } from "./OrganizationDialog.tsx";

export function RenameOrganization({ organization, dialog }: { organization: Organization; dialog: DialogControl }) {
  const t = useTranslations("organizations.form");
  const id = useId();

  const mutation = useChangeOrganization(async (sdk, name: string) =>
    unwrapSdkResult(await sdk.organizations.rename({ id: organization.id, name })),
  );

  const form = useForm({
    defaultValues: { name: organization.name },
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
    <OrganizationDialog
      action="rename"
      name={organization.name}
      form={form}
      failure={dialog.error && organizationFailure(dialog.error, "rename", [], organization)}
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
    </OrganizationDialog>
  );
}
