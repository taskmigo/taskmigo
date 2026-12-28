"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import type { Organization } from "@taskmigo/protocol";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { organizationFailure, possibleParents } from "./organization-model.ts";
import { useChangeOrganization } from "./organization-queries.ts";
import { OrganizationDialog } from "./OrganizationDialog.tsx";
import { ParentSelect } from "./ParentSelect.tsx";
import { useOrganizationTree } from "./use-organization-tree.ts";

export function MoveOrganization({ organization, dialog }: { organization: Organization; dialog: DialogControl }) {
  const tree = useOrganizationTree();

  const mutation = useChangeOrganization(async (sdk, parentId: string) =>
    // oxlint-disable-next-line unicorn/no-null -- The contract uses null for a root.
    unwrapSdkResult(await sdk.organizations.move({ id: organization.id, parentId: parentId || null })),
  );

  const form = useForm({
    defaultValues: { parentId: organization.parentId ?? "" },
    listeners: { onChange: () => dialog.clearError() },
    onSubmit: async ({ value }) =>
      dialog.run(async () => {
        await mutation.mutateAsync(value.parentId);
        dialog.close();
      }),
  });

  const canSubmit = useSelector(form.store, (state) => !state.isDefaultValue);

  return (
    <OrganizationDialog
      action="move"
      name={organization.name}
      form={form}
      failure={
        dialog.error &&
        organizationFailure(
          dialog.error,
          "move",
          tree.map((node) => node.organization),
          organization,
        )
      }
      canSubmit={canSubmit}
      dialog={dialog}
    >
      <form.Field name="parentId">
        {(field) => (
          <ParentSelect
            value={field.state.value}
            tree={tree}
            parents={possibleParents(tree, organization)}
            disabled={dialog.pending}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </OrganizationDialog>
  );
}
