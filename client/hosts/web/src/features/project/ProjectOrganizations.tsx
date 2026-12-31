"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import type { Project, ProjectOrganization, ProjectRole } from "@taskmigo/protocol";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { type DialogControl, useDialogs } from "@taskmigo/ui/Dialogs";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { Form } from "#/internal/shared/Form.tsx";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { explainsRefusal } from "./project-failure.ts";
import { useChangeProject, useProjectOrganizations } from "./project-queries.ts";

/**
 * The Organizations of one Project, with what the asked one may do: an owner invites and removes contributors, and
 * every Organization decides for itself whether it stays.
 */
export function ProjectOrganizations({
  project,
  readOnly,
  onLeft,
  dialog,
}: {
  project: Project;
  /** The asked Organization is archived, so it changes nothing. */
  readOnly: boolean;
  /** Told the name of the Project after the Organization left it. */
  onLeft: (name: string) => void;
  dialog: DialogControl;
}) {
  const t = useTranslations("projects.organizations");
  const roles = useTranslations("projects.role");
  const texts = useTranslations("projects");
  const errorText = useErrorText();
  const { confirm } = useDialogs();
  const canChange = useShown(changeActions.changeProjectParticipation) && !readOnly;
  const canInvite = useShown(changeActions.inviteToProject) && !readOnly;
  const { id, organizationId } = project;
  const accessScope = { organizationId };
  const query = useProjectOrganizations(organizationId, id);

  const participants = query.data?.organizations ?? project.organizations;
  const own = participants.find((participant) => participant.id === organizationId);
  const owner = own?.role === "OWNER";
  const writable = project.status === "ACTIVE";
  // Another owner that is not archived has to stay.

  const mayStopOwning = participants.some(
    (participant) => participant.id !== organizationId && participant.role === "OWNER" && !participant.archived,
  );

  const title = useRef<HTMLHeadingElement>(null);
  const refusal = useRef<HTMLDivElement>(null);

  const change = useChangeProject(async (sdk, withdrawn: string) =>
    unwrapSdkResult(await sdk.projects.withdrawInvitation({ id, invitationId: withdrawn, accessScope })),
  );

  // The pressed button can be far below the reason, so the reason takes the focus and comes into view.
  useEffect(() => {
    if (change.isError) {
      refusal.current?.focus();
    }
  }, [change.isError, change.submittedAt]);

  const demote = useChangeProject(async (sdk, _own: string) =>
    unwrapSdkResult(await sdk.projects.becomeContributor({ id, accessScope })),
  );

  const end = useChangeProject(async (sdk, endedOrganizationId: string) =>
    unwrapSdkResult(await sdk.projects.endParticipation({ id, endedOrganizationId, accessScope })),
  );

  // Only a refusal says that the list may be out of date.
  const explain = (error: unknown) => errorText(error, explainsRefusal(error) ? t("failure") : undefined);

  /**
   * Asks before a change that takes a button away. The question gives the focus back to what had it, so the title,
   * which stays, takes it first; a cancelled question returns it to the button.
   */
  const ask = async (pressed: HTMLElement, question: Parameters<typeof confirm>[0]) => {
    title.current?.focus();
    const done = await confirm(question);

    if (!done) {
      pressed.focus();
    }

    return done;
  };

  const askToEnd = async (participant: ProjectOrganization, pressed: HTMLElement) => {
    const leaves = participant.id === organizationId;
    const action = leaves ? "leave" : "remove";

    const done = await ask(pressed, {
      title: t(`${action}.title`, { name: participant.name, project: project.name }),
      description: t(`${action}.description`),
      confirmLabel: t(`${action}.submit`),
      cancelLabel: texts("cancel"),
      pendingLabel: t(`${action}.pending`),
      onConfirm: async () => end.mutateAsync(participant.id),
      failure: (error) => ({ title: t(`${action}.failed`), description: explain(error) }),
    });

    // The Project is no longer one of this Organization.
    if (done && leaves) {
      dialog.close();
      onLeft(project.name);
    }
  };

  const askToContribute = async (pressed: HTMLElement) => {
    await ask(pressed, {
      title: t("contributor.title", { project: project.name }),
      description: t("contributor.description"),
      confirmLabel: t("contributor.submit"),
      cancelLabel: texts("cancel"),
      pendingLabel: t("contributor.pending"),
      onConfirm: async () => demote.mutateAsync(organizationId),
      failure: (error) => ({ title: t("contributor.failed"), description: explain(error) }),
    });
  };

  return (
    <Dialog {...dialog.root}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle ref={title} tabIndex={-1} className="pr-6 wrap-anywhere">
            {t("title", { name: project.name })}
          </DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {query.isPending && <p role="status">{t("loading")}</p>}
        {query.isError && (
          <Alert variant="destructive">
            <AlertTitle>{t("unavailable")}</AlertTitle>
            <AlertDescription>
              <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
                {texts("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {change.isError && (
          <Alert ref={refusal} tabIndex={-1} variant="destructive">
            <AlertTitle>{t("changeFailed")}</AlertTitle>
            <AlertDescription>{explain(change.error)}</AlertDescription>
          </Alert>
        )}
        {(readOnly || !writable) && (
          <p className="text-sm text-muted-foreground">{t(readOnly ? "organizationArchived" : "archived")}</p>
        )}
        <ul className="divide-y">
          {participants.map((participant) => {
            const isOwn = participant.id === organizationId;

            return (
              <li key={participant.id} className="space-y-2 py-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="min-w-0 font-medium wrap-anywhere">{participant.name}</span>
                  <span className="font-mono text-xs wrap-anywhere text-muted-foreground">{participant.key}</span>
                  <Badge variant="secondary">{roles(participant.role)}</Badge>
                  {participant.archived && <Badge variant="secondary">{texts("status.ARCHIVED")}</Badge>}
                </div>
                {canChange && isOwn && participant.role === "OWNER" && !mayStopOwning && (
                  <p className="text-sm text-muted-foreground">{t("ownerNeeded")}</p>
                )}
                {canChange && (
                  <div className="flex flex-wrap gap-2">
                    {isOwn && participant.role === "OWNER" && mayStopOwning && writable && (
                      <Button variant="outline" onClick={(event) => void askToContribute(event.currentTarget)}>
                        {t("makeContributor")}
                      </Button>
                    )}
                    {isOwn && (participant.role === "CONTRIBUTOR" || mayStopOwning) && (
                      <Button
                        variant="destructive-outline"
                        onClick={(event) => void askToEnd(participant, event.currentTarget)}
                      >
                        {t("leave.action")}
                      </Button>
                    )}
                    {!isOwn && owner && participant.role === "CONTRIBUTOR" && writable && (
                      <Button
                        variant="destructive-outline"
                        aria-label={t("remove.actionNamed", { name: participant.name })}
                        onClick={(event) => void askToEnd(participant, event.currentTarget)}
                      >
                        {t("remove.action")}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
          {query.data?.invitations.map((invitation) => (
            <li key={invitation.id} className="flex min-w-0 flex-wrap items-center gap-2 py-3">
              <span className="min-w-0 font-medium wrap-anywhere">{invitation.organizationName}</span>
              <span className="font-mono text-xs wrap-anywhere text-muted-foreground">
                {invitation.organizationKey}
              </span>
              <Badge variant="secondary">{t("invited", { role: roles(invitation.role) })}</Badge>
              {canInvite && (
                <Button
                  variant="outline"
                  disabled={change.isPending}
                  aria-label={t("withdrawNamed", { name: invitation.organizationName })}
                  onClick={() => change.mutate(invitation.id)}
                >
                  {t("withdraw")}
                </Button>
              )}
            </li>
          ))}
        </ul>
        {owner && canInvite && writable && (
          <InviteOrganization
            project={project}
            participantKeys={participants.map(({ key }) => key)}
            openKeys={query.data?.invitations.map(({ organizationKey }) => organizationKey) ?? []}
            onInvite={() => change.reset()}
          />
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => dialog.close()}>
            {texts("close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Invites by the exact key, so no list of Organizations is offered. A refusal keeps what was entered. */
function InviteOrganization({
  project,
  participantKeys,
  openKeys,
  onInvite,
}: {
  project: Project;
  /** The keys of the Organizations that take part. */
  participantKeys: readonly string[];
  /** The keys of the Organizations with an open invitation. */
  openKeys: readonly string[];
  onInvite: () => void;
}) {
  const t = useTranslations("projects.organizations");
  const roles = useTranslations("projects.role");
  const errorText = useErrorText();
  const id = useId();

  const invite = useChangeProject(
    async (sdk, input: { organizationKey: string; role: ProjectRole }) =>
      unwrapSdkResult(
        await sdk.projects.invite({
          id: project.id,
          accessScope: { organizationId: project.organizationId },
          ...input,
        }),
      ).data,
  );

  // Who manages both Organizations adds the other one at once, so the two outcomes are told apart.
  const [sent, setSent] = useState<{ key: string; joined: boolean }>();
  const keyInput = useRef<HTMLInputElement>(null);

  const form = useForm({
    defaultValues: { organizationKey: "", role: "CONTRIBUTOR" as ProjectRole },
    listeners: { onChange: () => invite.reset() },
    onSubmit: async ({ value }) => {
      onInvite();
      setSent(undefined);

      try {
        const { invitations } = await invite.mutateAsync(value);
        const sentKey = value.organizationKey.trim().toLowerCase();

        // A contributor who is invited to own takes part already, so only the invitations tell the two apart.
        setSent({ key: sentKey, joined: !invitations.some((each) => each.organizationKey === sentKey) });
      } catch {
        // The mutation keeps the reason.
        return;
      }
      form.reset();
      keyInput.current?.focus();
    },
  });

  const key = useSelector(form.store, (state) => state.values.organizationKey);
  const items = (["CONTRIBUTOR", "OWNER"] as const).map((value) => ({ value, label: roles(value) }));

  return (
    <Form form={form} className="min-w-0 space-y-3 border-t pt-4">
      {invite.isError && (
        <Alert variant="destructive">
          <AlertTitle>{t("inviteFailed")}</AlertTitle>
          <AlertDescription>
            {errorText(invite.error, explainsRefusal(invite.error) ? t("inviteFailure") : undefined)}
          </AlertDescription>
        </Alert>
      )}
      <form.Field name="organizationKey">
        {(field) => (
          <div className="min-w-0 space-y-2">
            <Label htmlFor={id + "-key"}>{t("key")}</Label>
            <FormInput
              ref={keyInput}
              id={id + "-key"}
              required
              maxLength={100}
              spellCheck={false}
              autoComplete="off"
              className="font-mono"
              readOnly={invite.isPending}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          </div>
        )}
      </form.Field>
      <form.Field name="role">
        {(field) => (
          <div className="min-w-0 space-y-2">
            <Label htmlFor={id + "-role"}>{t("role")}</Label>
            <p id={id + "-role-help"} className="text-sm text-muted-foreground">
              {t("roleHelp")}
            </p>
            <Select
              items={items}
              value={field.state.value}
              disabled={invite.isPending}
              onValueChange={(next) => {
                if (next) {
                  field.handleChange(next as ProjectRole);
                }
              }}
            >
              <FormSelectTrigger id={id + "-role"} aria-describedby={id + "-role-help"}>
                <SelectValue />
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
      <Button type="submit" disabled={!key.trim() || invite.isPending}>
        {invite.isPending ? t("inviting") : t("invite")}
      </Button>
      <p role="status" className="text-sm wrap-anywhere text-muted-foreground">
        {/* Neither a removed Organization takes part nor a withdrawn invitation waits any more. */}
        {sent &&
          (sent.joined ? participantKeys : openKeys).includes(sent.key) &&
          t(sent.joined ? "joined" : "sent", { key: sent.key })}
      </p>
    </Form>
  );
}
