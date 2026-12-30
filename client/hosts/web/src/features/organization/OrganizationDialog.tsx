"use client";

import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import type { Form } from "#/internal/shared/Form.tsx";
import { ChangeDialog } from "#/features/shared/ChangeDialog.tsx";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import type { organizationFailure } from "./organization-model.ts";

/** The frame of a form that changes one Organization. */
export function OrganizationDialog({
  action,
  name,
  form,
  failure,
  canSubmit,
  dialog,
  children,
}: {
  action: "create" | "rename" | "move";
  name: string;
  form: ComponentProps<typeof Form>["form"];
  failure: ReturnType<typeof organizationFailure> | undefined;
  canSubmit: boolean;
  dialog: DialogControl;
  children: ReactNode;
}) {
  const t = useTranslations("organizations");
  const errorText = useErrorText();

  return (
    <ChangeDialog
      title={t(`${action}.title`, { name })}
      description={t(`${action}.description`)}
      form={form}
      failure={
        failure
          ? { title: t(`${action}.failed`), description: errorText(dialog.error, t(`failure.${failure}`)) }
          : undefined
      }
      labels={{ cancel: t("cancel"), submit: t(`${action}.submit`), pending: t(`${action}.pending`) }}
      canSubmit={canSubmit}
      dialog={dialog}
    >
      {children}
    </ChangeDialog>
  );
}
