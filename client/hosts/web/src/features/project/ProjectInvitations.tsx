"use client";

import type { ReceivedProjectInvitation } from "@taskmigo/protocol";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useRef } from "react";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { explainsRefusal } from "./project-failure.ts";
import { useChangeProject, useProjectInvitations } from "./project-queries.ts";

/** The invitations that wait for an answer of this Organization. Nothing shows while there is none to tell about. */
export function ProjectInvitations({ organizationId, readOnly }: { organizationId: string; readOnly: boolean }) {
  const t = useTranslations("projects.invitations");
  const retry = useTranslations("projects");
  const errorText = useErrorText();
  const query = useProjectInvitations(organizationId);
  const mayAnswer = useShown(changeActions.answerProjectInvitations);
  const heading = useId();
  const accepted = useRef<HTMLParagraphElement>(null);

  // One change for all of them: its outcome stays when the answered invitation has gone from the list.
  const answer = useChangeProject(async (sdk, input: { invitation: ReceivedProjectInvitation; accept: boolean }) => {
    const target = { invitationId: input.invitation.id, accessScope: { organizationId } };

    return unwrapSdkResult(
      input.accept ? await sdk.projects.acceptInvitation(target) : await sdk.projects.declineInvitation(target),
    );
  });

  // The pressed button went with its invitation, so the focus moves to what is said about it.
  useEffect(() => {
    if (answer.isSuccess) {
      accepted.current?.focus();
    }
  }, [answer.isSuccess, answer.submittedAt]);

  if (query.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t("unavailable")}</AlertTitle>
        <AlertDescription>
          <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
            {retry("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const invitations = query.data ?? [];
  const answered = answer.variables?.invitation.project.name ?? "";

  if (invitations.length === 0 && !answer.isError && !answer.isSuccess) {
    return;
  }

  return (
    <section aria-labelledby={heading} className="space-y-3">
      <h2 id={heading} className="text-base font-semibold">
        {t("title")}
      </h2>
      {answer.isError && (
        <Alert variant="destructive">
          <AlertTitle>{t(answer.variables.accept ? "acceptFailed" : "declineFailed", { name: answered })}</AlertTitle>
          <AlertDescription>
            {errorText(
              answer.error,
              explainsRefusal(answer.error) ? t(answer.variables.accept ? "failure" : "declineFailure") : undefined,
            )}
          </AlertDescription>
        </Alert>
      )}
      {answer.isSuccess && (
        <p ref={accepted} role="status" tabIndex={-1} className="text-sm wrap-anywhere text-muted-foreground">
          {t(answer.variables.accept ? "accepted" : "declined", { name: answered })}
        </p>
      )}
      {readOnly && invitations.length > 0 && <p className="text-sm text-muted-foreground">{t("readOnly")}</p>}
      <ul className="space-y-3">
        {invitations.map((invitation) => (
          <Invitation
            key={invitation.id}
            invitation={invitation}
            answerable={mayAnswer && !readOnly}
            pending={answer.isPending}
            onAnswer={(accept) => answer.mutate({ invitation, accept })}
          />
        ))}
      </ul>
    </section>
  );
}

function Invitation({
  invitation,
  answerable,
  pending,
  onAnswer,
}: {
  invitation: ReceivedProjectInvitation;
  answerable: boolean;
  pending: boolean;
  onAnswer: (accept: boolean) => void;
}) {
  const t = useTranslations("projects.invitations");
  const roles = useTranslations("projects.role");
  const format = useFormatter();

  const owners = format.list(
    invitation.owners.map(({ name }) => name),
    { type: "conjunction" },
  );

  return (
    <li className="space-y-3 rounded-lg border p-4">
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere">{invitation.project.name}</p>
        <p className="font-mono text-xs wrap-anywhere text-muted-foreground">{invitation.project.key}</p>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {t("offer", { role: roles(invitation.role), owners })}
        </p>
      </div>
      {answerable && (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={pending}
            aria-label={t("acceptNamed", { name: invitation.project.name })}
            onClick={() => onAnswer(true)}
          >
            {t("accept")}
          </Button>
          <Button
            variant="outline"
            disabled={pending}
            aria-label={t("declineNamed", { name: invitation.project.name })}
            onClick={() => onAnswer(false)}
          >
            {t("decline")}
          </Button>
        </div>
      )}
    </li>
  );
}
