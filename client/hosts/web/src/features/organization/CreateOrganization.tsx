"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { Choice } from "#/features/identity/AssignmentPicker.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { AdministratorsField } from "./AdministratorsField.tsx";
import { keyFromName, organizationFailure, possibleParents, validKey } from "./organization-model.ts";
import { useChangeOrganization } from "./organization-queries.ts";
import { OrganizationDialog } from "./OrganizationDialog.tsx";
import { ParentSelect } from "./ParentSelect.tsx";
import { useOrganizationTree } from "./use-organization-tree.ts";

interface NewOrganization {
  name: string;
  key: string;
  parentId: string;
  administrators: readonly Choice[];
}

const check = ({ value }: { value: NewOrganization }) =>
  value.name.trim() && validKey(value.key) && value.administrators.length > 0 ? undefined : "invalid";

/** The creator is suggested as the administrator, because nobody else gets access by creating an Organization. */
export function CreateOrganization({ creator, dialog }: { creator: Choice | undefined; dialog: DialogControl }) {
  const t = useTranslations("organizations.form");
  const id = useId();
  const tree = useOrganizationTree();
  // The key follows the name until the user writes one.
  const [ownKey, setOwnKey] = useState(false);

  const mutation = useChangeOrganization(async (sdk, { name, key, parentId, administrators }: NewOrganization) =>
    unwrapSdkResult(
      await sdk.organizations.create({
        name,
        key,
        ...(parentId && { parentId }),
        administratorIds: administrators.map((person) => person.id),
      }),
    ),
  );

  const form = useForm({
    defaultValues: {
      name: "",
      key: "",
      parentId: "",
      administrators: creator ? [creator] : [],
    } as NewOrganization,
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
    <OrganizationDialog
      action="create"
      name={values.name}
      form={form}
      failure={
        dialog.error &&
        organizationFailure(
          dialog.error,
          "create",
          tree.map(({ organization }) => organization),
          { key: values.key },
        )
      }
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
      <form.Field name="parentId">
        {(field) => (
          <ParentSelect
            value={field.state.value}
            tree={tree}
            parents={possibleParents(tree)}
            disabled={dialog.pending}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="administrators">
        {(field) => (
          <AdministratorsField value={field.state.value} disabled={dialog.pending} onChange={field.handleChange} />
        )}
      </form.Field>
    </OrganizationDialog>
  );
}
