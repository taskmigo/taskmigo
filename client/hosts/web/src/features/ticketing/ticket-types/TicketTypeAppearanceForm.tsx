"use client";

import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useForm, useSelector } from "@tanstack/react-form";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormSelectTrigger } from "@taskmigo/ui/Form";
import { isAppearanceColor } from "@taskmigo/ui/AppearanceColor";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { ColorPicker } from "@taskmigo/ui/ColorPicker";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Form } from "#/internal/shared/Form.tsx";
import { isExpiredSession } from "#/internal/shared/resources/sdk-result.ts";
import { type TicketType } from "#/features/ticketing/model.ts";
import { panel, panelActions } from "../panel";
import {
  defaultTicketTypeAppearance,
  isTicketTypeIcon,
  resolveTicketTypeAppearance,
  TicketTypeBadge,
  TicketTypeGlyph,
  ticketTypeIcons,
  type TicketTypeIcon,
} from "./TicketTypeBadge";
import { useUpdateTicketType } from "./ticket-type-queries";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";

function IconOption({ icon, label }: { icon: TicketTypeIcon; label: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <TicketTypeGlyph icon={icon} />
      <span className="truncate">{label}</span>
    </span>
  );
}

export function TicketTypeAppearanceForm({ type }: { type: TicketType }) {
  const t = useTranslations("ticketTypes.appearance");
  const icons = useTranslations("ticketTypes.icons");
  const readOnlyWork = useReadOnlyWork();
  const canEdit = useShown(changeActions.editTicketType);
  // Without the action the values are shown as in an archived Organization.
  const readOnly = readOnlyWork || !canEdit;
  const errorText = useErrorText();
  const [saved, setSaved] = useState(() => resolveTicketTypeAppearance(type));

  const mutation = useUpdateTicketType(type.id, (updated) => {
    if (!isAppearanceColor(updated.color ?? undefined) || !isTicketTypeIcon(updated.icon)) {
      throw new Error("The server returned unexpected appearance metadata.");
    }

    return resolveTicketTypeAppearance(updated);
  });

  const form = useForm({
    defaultValues: saved,
    validators: { onChange: ({ value }) => (isAppearanceColor(value.color) ? undefined : t("invalidColor")) },
    listeners: { onChange: () => mutation.reset() },
    onSubmit: async ({ value }) => {
      const patch = {
        ...(value.color === saved.color ? {} : { color: value.color }),
        ...(value.icon === saved.icon ? {} : { icon: value.icon }),
      };

      // The mutation keeps the error, and the form keeps its values.
      await mutation
        .mutateAsync(patch, {
          onSuccess: (appearance) => {
            // The saved values must change first, because `defaultValues` comes from them.
            setSaved(appearance);
            form.reset(appearance);
          },
        })
        .catch(() => {});
    },
  });

  const { color, icon } = useSelector(form.store, (state) => state.values);
  const changed = useSelector(form.store, (state) => !state.isDefaultValue);
  const valid = isAppearanceColor(color);
  const saving = mutation.isPending;
  const failure = mutation.isError && !isExpiredSession(mutation.error);
  useWarnBeforeLeaving(() => !form.state.isDefaultValue);

  return (
    <Form form={form} className={`space-y-4 ${panel}`} aria-labelledby="type-appearance">
      <h2 id="type-appearance" className="font-semibold">
        {t("title")}
      </h2>
      <div className="space-y-4">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="appearance-color">{t("color")}</Label>
          <form.Field name="color">
            {(field) => (
              <ColorPicker
                id="appearance-color"
                value={field.state.value}
                disabled={saving || readOnly}
                preview={<TicketTypeBadge type={{ name: type.name, color, icon }} />}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
          {!valid && <p className="text-xs text-destructive">{t("invalidColor")}</p>}
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="appearance-icon">{t("icon")}</Label>
          <form.Field name="icon">
            {(field) => (
              <Select
                items={ticketTypeIcons.map((value) => ({ value, label: icons(value) }))}
                value={field.state.value}
                disabled={saving || readOnly}
                onValueChange={(value) => {
                  if (value && isTicketTypeIcon(value)) {
                    field.handleChange(value);
                  }
                }}
              >
                <FormSelectTrigger id="appearance-icon">
                  <SelectValue>
                    <IconOption icon={field.state.value} label={icons(field.state.value)} />
                  </SelectValue>
                </FormSelectTrigger>
                <SelectContent>
                  {ticketTypeIcons.map((option) => (
                    <SelectItem key={option} value={option}>
                      <IconOption icon={option} label={icons(option)} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </form.Field>
        </div>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-3 border-t pt-4">
        <span className="text-sm text-muted-foreground">{t("preview")}</span>
        <TicketTypeBadge type={{ name: type.name, color, icon }} />
      </div>
      {mutation.isSuccess && (
        <p role="status" className="text-sm">
          {t("saved")}
        </p>
      )}
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>{t("failed")}</AlertTitle>
          <AlertDescription>{errorText(mutation.error) ?? t("failed")}</AlertDescription>
        </Alert>
      )}
      {!readOnly && (
        <div className={panelActions}>
          <Button
            variant="outline"
            disabled={
              saving || (color === defaultTicketTypeAppearance.color && icon === defaultTicketTypeAppearance.icon)
            }
            onClick={() => {
              form.setFieldValue("color", defaultTicketTypeAppearance.color);
              form.setFieldValue("icon", defaultTicketTypeAppearance.icon);
            }}
          >
            {t("reset")}
          </Button>
          <Button type="submit" disabled={!valid || !changed || saving}>
            {saving ? t("saving") : t("save")}
          </Button>
        </div>
      )}
    </Form>
  );
}
