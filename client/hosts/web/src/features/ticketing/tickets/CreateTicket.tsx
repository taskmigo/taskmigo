"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { formLinkVariants, FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { routes } from "#/routes.ts";
import { useQuery } from "@tanstack/react-query";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { useLabel } from "#/features/ticketing/labels/use-label.ts";
import { isMarkdownDescription } from "#/features/ticketing/model.ts";
import { TicketFieldInputs } from "./TicketFieldInputs";
import { readTicketCreation } from "./ticket-form-values";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { propertyGrid, TicketWorkspace } from "./TicketWorkspace";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

export function CreateTicket() {
  const t = useTranslations("tickets.create");
  const sdk = useSDK();
  const label = useLabel();
  const errorText = useErrorText();
  const recoverSession = useSessionRecovery();

  const resource = useQuery({
    queryKey: ["ticketTypes"],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.list({ signal })),
  });

  const router = useRouter();
  const [typeId, setTypeId] = useState("");
  const [failure, setFailure] = useState<string>();
  const [saving, setSaving] = useState(false);

  const types = resource.data?.data.filter((type) => type.status === "ACTIVE" && type.currentTemplate) ?? [];
  const loadFailure = errorText(resource.error);
  const selected = types.find((type) => type.id === typeId);
  const fields = selected?.currentTemplate?.fields ?? [];
  const hasDescription = fields.some((field) => isMarkdownDescription(field));
  const editor = useRef<HTMLFormElement>(null);
  const { release } = useUnsavedChanges();

  // Disabled controls have no form data, so a pending creation counts as unsaved by itself.
  useWarnBeforeLeaving(
    () => saving || (!!editor.current && [...new FormData(editor.current).values()].some((value) => value !== "")),
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected?.currentTemplate || saving) {
      return;
    }
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setFailure(undefined);
    try {
      unwrapSdkResult(
        await sdk.tickets.create({
          ticketTypeId: selected.id,
          expectedTemplateVersionId: selected.currentTemplate.id,
          ...readTicketCreation(form, fields, label),
        }),
      );

      release();
      router.push(routes.tickets);
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(errorText(error) ?? t("failed"));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label={t("workspace")} className="min-w-0 space-y-6">
      <form ref={editor} className="space-y-4" onSubmit={submit}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
          {types.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Link href={routes.tickets} data-discards-changes className={formLinkVariants("outline")}>
                {t("cancel")}
              </Link>
              <Button disabled={!selected || saving} type="submit">
                {saving ? t("creating") : t("title")}
              </Button>
            </div>
          )}
        </div>
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("failed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        {resource.isPending && <p role="status">{t("loadingTypes")}</p>}
        {loadFailure && (
          <Alert variant="destructive">
            <AlertTitle>{t("loadTypesFailed")}</AlertTitle>
            <AlertDescription>
              {loadFailure}
              <Button type="button" variant="outline" className="mt-3" onClick={() => void resource.refetch()}>
                {t("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {resource.isSuccess && !loadFailure && types.length === 0 && (
          <div className="space-y-3">
            <p>{t("noTypes")}</p>
            <Link href={routes.tickets} className={formLinkVariants("outline")}>
              {t("cancel")}
            </Link>
          </div>
        )}
        {resource.isSuccess && types.length > 0 && (
          <>
            <div className="space-y-2">
              <Label htmlFor="work-title">{t("titleLabel")}</Label>
              <FormInput id="work-title" name="title" required disabled={saving} />
            </div>
            <TicketWorkspace
              editableDescription
              description={
                hasDescription && <TicketFieldInputs key={typeId} fields={fields} markdown disabled={saving} />
              }
              properties={
                <div className={propertyGrid(hasDescription)}>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="ticket-type">{t("ticketType")}</Label>
                    <Select
                      items={types.map((type) => ({ value: type.id, label: type.name }))}
                      value={typeId}
                      name="ticketTypeId"
                      required
                      disabled={saving}
                      onValueChange={(value) => {
                        setTypeId(value ?? "");
                        setFailure(undefined);
                      }}
                    >
                      <FormSelectTrigger
                        id="ticket-type"
                        className="bg-background dark:bg-background dark:hover:bg-background"
                      >
                        <SelectValue>{selected ? <TicketTypeBadge type={selected} /> : t("chooseType")}</SelectValue>
                      </FormSelectTrigger>
                      <SelectContent>
                        {types.map((type) => (
                          <SelectItem key={type.id} value={type.id}>
                            <TicketTypeBadge type={type} surface="popover" />
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="work-status">{t("status")}</Label>
                    <FormInput id="work-status" name="status" required disabled={saving} />
                  </div>
                  <TicketFieldInputs key={typeId} fields={fields} disabled={saving} />
                </div>
              }
            />
          </>
        )}
      </form>
    </section>
  );
}
