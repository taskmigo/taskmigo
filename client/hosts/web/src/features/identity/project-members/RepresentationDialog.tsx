"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import type { ProjectMember, ProjectRepresentation } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";
import { Form } from "#/internal/shared/Form.tsx";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { contains, dayInUtc, todayInUtc } from "../organization-access/affiliation-model.ts";
import { projectMemberQuery } from "./member-query.ts";
import {
  endingMembership,
  representationProblem,
  suggestedDays,
  suggestedOrganization,
} from "./representation-model.ts";
import { useProjectPlace } from "./project-place.ts";

const failures = new Map([
  [400, "invalid"],
  [403, "refused"],
  [404, "unavailable"],
  [409, "conflict"],
] as const);

const startProblems = new Set(["startRequired", "startedStaysStarted"]);
const endProblems = new Set(["endBeforeStart", "endedStaysEnded"]);

/** Adds a representation, changes its days or ends it. It stays open with the reason when the change is refused. */
export function RepresentationDialog({
  action,
  member,
  record,
  dialog,
}: {
  action: "add" | "edit" | "end";
  /** The person as the page read them; the dialog follows what is read after that. */
  member: ProjectMember;
  /** The representation that changes; none while one is added. */
  record?: ProjectRepresentation;
  dialog: DialogControl;
}) {
  const t = useTranslations("representations");
  const affiliations = useTranslations("affiliations");
  const sdk = useSDK();
  const client = useQueryClient();
  const errorText = useErrorText();
  const organizationFieldId = useId();
  const startId = useId();
  const endId = useId();
  const { organizationId, projectId } = useProjectPlace();
  const accessScope = { organizationId, projectId };
  // A refusal is explained by what the Project and the person are like now.
  const query = useQuery({ ...projectMemberQuery(sdk, accessScope, member.userId), initialData: member });
  const person = query.data ?? member;
  const current = record && person.representations.find((representation) => representation.id === record.id);
  const offered = person.organizations.filter((organization) => organization.participating && !organization.archived);

  const mutation = useMutation({
    mutationFn: async (values: { organizationId: string; startDate: string; endDate: string }) => {
      const days = { startDate: values.startDate, ...(values.endDate && { endDate: values.endDate }) };
      const target = { userId: member.userId, accessScope };

      return unwrapSdkResult(
        record
          ? await sdk.projectMembers.updateRepresentation({
              ...target,
              ...days,
              recordId: record.id,
              version: record.version,
            })
          : await sdk.projectMembers.addRepresentation({
              ...target,
              ...days,
              organizationId: values.organizationId,
            }),
      );
    },
    onSettled: async () => client.invalidateQueries({ queryKey: ["project-members"] }),
  });

  const suggested = suggestedDays(member.memberships);
  // Adding starts with an Organization that the person can be recorded for, or with none to be chosen, so that it opens
  // without a problem.
  const unrepresented = suggestedOrganization(offered, member.representations, suggested);
  const opening = record ? { startDate: record.startDate, endDate: record.endDate ?? "" } : suggested;

  const form = useForm({
    defaultValues: {
      organizationId: record?.organizationId ?? unrepresented?.id ?? "",
      startDate: opening.startDate,
      endDate: action === "end" ? todayInUtc() : opening.endDate,
    },
    listeners: { onChange: () => dialog.clearError() },
    onSubmit: async ({ value }) =>
      dialog.run(async () => {
        await mutation.mutateAsync(value);
        dialog.close();
      }),
  });

  const values = useSelector(form.store, (state) => state.values);
  const unchanged = useSelector(form.store, (state) => state.isDefaultValue);
  const found = representationProblem(values, person.memberships, person.representations, record);
  // While the change is on its way, what was just saved would read as an overlap with itself.
  const problem = dialog.pending ? undefined : found;
  // One that left while the dialog was open is no longer read, unless a representation names it.
  const before = member.organizations.find((candidate) => candidate.id === values.organizationId);

  const organization =
    person.organizations.find((candidate) => candidate.id === values.organizationId) ??
    (before && { ...before, participating: false });

  const gainsDays =
    !record || !contains(record, { startDate: values.startDate, ...(values.endDate && { endDate: values.endDate }) });

  const gone = gainsDays && organization !== undefined && (!organization.participating || organization.archived);
  const changed = current !== undefined && record !== undefined && current.version !== record.version;
  const status = dialog.error instanceof SdkRequestError ? dialog.error.status : undefined;
  // Without an answer, or with a server error, the representation may have been saved.
  const refused = status !== undefined && status < 500;
  const failed = dialog.error !== undefined && dialog.error !== null;

  // The chosen one stays listed after it has left, or the field would change to another one by itself.
  const listed =
    organization && !offered.some(({ id }) => id === organization.id) ? [...offered, organization] : offered;

  const items = listed.map((value) => ({ value: value.id, label: `${value.name} (${value.key})` }));
  const submitLabel = { add: "add", edit: "save", end: "end" } as const;
  const blocked = found !== undefined || gone || changed || !values.organizationId;

  const format = useFormatter();
  const startErrorId = useId();
  const endErrorId = useId();
  // A membership that ends too early is named with its last day, which says what to enter.
  const short = record ? undefined : endingMembership(person.memberships, values);

  const explained = (value: NonNullable<typeof found>) => {
    if (value === "outsideMembership" && short?.endDate) {
      return t("afterMembershipEnd", {
        date: format.dateTime(dayInUtc(short.endDate), { dateStyle: "medium", timeZone: "UTC" }),
      });
    }

    return value === "outsideMembership" || value === "otherMembership" || value === "overlaps"
      ? t(value)
      : affiliations(value);
  };

  // An unchanged record that is being edited has nothing to explain yet.
  const shown = gone || changed || failed || (action === "edit" && unchanged) ? undefined : problem;
  const startError = shown !== undefined && startProblems.has(shown) ? explained(shown) : undefined;
  // A membership that is named with its last day is something to say about the end date.
  const endsTooLate = shown === "outsideMembership" && short?.endDate;
  const endError = shown !== undefined && (endProblems.has(shown) || endsTooLate) ? explained(shown) : undefined;
  const otherError = shown !== undefined && !startError && !endError ? explained(shown) : undefined;

  const reason = () => {
    if (status !== 409) {
      return t(`failure.${failures.get(status as 400) ?? "unconfirmed"}`);
    }

    if (gone) {
      return t("organizationGone", { name: organization.name });
    }

    if (changed) {
      return t("changedMeanwhile");
    }

    return found === "outsideMembership" || found === "otherMembership" || found === "overlaps"
      ? explained(found)
      : t("failure.conflict");
  };

  return (
    <Dialog {...dialog.root}>
      <DialogContent>
        <Form form={form} className="min-w-0 space-y-4">
          <DialogHeader>
            <DialogTitle className="pr-6">{t(`${action}Title`)}</DialogTitle>
            <DialogDescription>{affiliations("daysNote")}</DialogDescription>
          </DialogHeader>
          {failed && (
            <Alert variant="destructive">
              <AlertTitle>{affiliations(refused ? "saveFailed" : "unconfirmedTitle")}</AlertTitle>
              <AlertDescription>{errorText(dialog.error, reason())}</AlertDescription>
            </Alert>
          )}
          {record ? (
            <p className="text-sm font-medium wrap-anywhere">{organization?.name}</p>
          ) : (
            <form.Field name="organizationId">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor={organizationFieldId}>{t("organization")}</Label>
                  <Select
                    items={items}
                    value={field.state.value}
                    disabled={dialog.pending}
                    onValueChange={(next) => {
                      if (next) {
                        field.handleChange(next as string);
                      }
                    }}
                  >
                    <FormSelectTrigger id={organizationFieldId}>
                      <SelectValue placeholder={t("chooseOrganization")} />
                    </FormSelectTrigger>
                    <SelectContent>
                      {items.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form.Field>
          )}
          {action !== "end" && (
            <form.Field name="startDate">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor={startId}>{affiliations("startDate")}</Label>
                  <FormInput
                    id={startId}
                    type="date"
                    required
                    disabled={dialog.pending}
                    value={field.state.value}
                    aria-invalid={startProblems.has(problem ?? "")}
                    aria-describedby={startError ? startErrorId : undefined}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                  {startError && (
                    <p id={startErrorId} role="alert" className="text-sm text-destructive">
                      {startError}
                    </p>
                  )}
                </div>
              )}
            </form.Field>
          )}
          <form.Field name="endDate">
            {(field) => (
              <div className="min-w-0 space-y-2">
                <Label htmlFor={endId}>{affiliations(action === "end" ? "lastDay" : "endDate")}</Label>
                <FormInput
                  id={endId}
                  type="date"
                  required={action === "end"}
                  aria-invalid={endError !== undefined || endProblems.has(problem ?? "")}
                  aria-describedby={endError ? endErrorId : undefined}
                  disabled={dialog.pending}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
                {endError && (
                  <p id={endErrorId} role="alert" className="text-sm text-destructive">
                    {endError}
                  </p>
                )}
              </div>
            )}
          </form.Field>
          {!failed && !dialog.pending && (gone || changed) && (
            <p role="alert" className="text-sm text-destructive">
              {gone ? t("organizationGone", { name: organization.name }) : t("changedMeanwhile")}
            </p>
          )}
          {otherError && (
            <p role="alert" className="text-sm text-destructive">
              {otherError}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={dialog.pending} onClick={() => dialog.close()}>
              {affiliations("cancel")}
            </Button>
            <Button type="submit" disabled={blocked || dialog.pending || (action === "edit" && unchanged)}>
              {affiliations(dialog.pending ? "saving" : submitLabel[action])}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
