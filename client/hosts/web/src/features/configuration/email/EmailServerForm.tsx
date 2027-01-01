"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import type { EmailConfiguration, EmailServer, EmailTransport } from "@taskmigo/protocol";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { Form } from "#/internal/shared/Form.tsx";
import { isExpiredSession, SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import {
  changesPasswordOwner,
  inputOf,
  needsPassword,
  portAfterTransport,
  problemsOf,
  valuesOf,
  type EmailValues,
} from "./email-model.ts";
import { configurationKey, testKey } from "./email-queries.ts";
import { EmailTestSection } from "./EmailTestSection.tsx";

const transports = ["STARTTLS", "TLS"] as const satisfies readonly EmailTransport[];

/** The longest values that the server accepts. */
const lengths = {
  host: 253,
  port: 5,
  username: 255,
  password: 1024,
  senderName: 100,
  senderEmail: 254,
  replyToEmail: 254,
} as const;

export function EmailServerForm({ configuration }: { configuration: EmailConfiguration }) {
  const t = useTranslations("email");
  const sdk = useSDK();
  const errorText = useErrorText();
  const queries = useQueryClient();
  const { confirm } = useDialogs();
  const canChange = useShown(changeActions.changeEmail) && configuration.permissions.change;
  const canRemove = useShown(changeActions.removeEmail) && configuration.permissions.remove;
  const canTest = useShown(changeActions.testEmail) && configuration.permissions.test;
  const { setup } = configuration;
  const latest = configuration.server;
  // The saved settings that the values of the form came from. A save names their version, so that a change made
  // elsewhere meanwhile is never overwritten unseen.
  const [server, setServer] = useState(latest);

  // The password is never handed to a mutation, whose variables the query client keeps.
  const [failure, setFailure] = useState<unknown>();
  const [notice, setNotice] = useState<"saved" | "removed">();
  const [passwordCleared, setPasswordCleared] = useState(false);
  const [reloadFailed, setReloadFailed] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const portEdited = useRef(false);

  function keep(next: EmailServer) {
    queries.setQueryData<EmailConfiguration>(configurationKey, (current) => current && { ...current, server: next });
    void queries.invalidateQueries({ queryKey: testKey });
  }

  /** Makes the form show these saved settings, without what was typed over earlier ones. */
  function adopt(next: EmailServer) {
    setServer(next);
    form.reset(valuesOf(next));
    portEdited.current = false;
    setReplacing(false);
    setFailure(undefined);
    setPasswordCleared(false);
    setReloadFailed(false);
  }

  const form = useForm({
    defaultValues: valuesOf(server),
    listeners: {
      onChange: () => {
        setNotice(undefined);
        setFailure(undefined);
        setPasswordCleared(false);
      },
    },
    onSubmit: async ({ value }) => {
      const [first] = problemsOf(server, value, { replacing, activeKey: setup.activeKey }).keys();

      if (first) {
        document.querySelector<HTMLElement>("#email-" + first)?.focus();

        return;
      }

      if (server.username && !value.username && !(await confirm(turnOffAuthentication()))) {
        return;
      }
      setNotice(undefined);
      setFailure(undefined);
      try {
        const next = unwrapSdkResult(await sdk.email.save(inputOf(server.version, value))).data;
        keep(next);
        adopt(next);
        setNotice("saved");
      } catch (error) {
        form.setFieldValue("password", "", { dontRunListeners: true });
        setPasswordCleared(value.password !== "");
        // A password that was typed to replace the saved one is still wanted: a blank field must not keep the old one.
        setReplacing(server.passwordSet && value.password !== "");
        setFailure(error);
      }
    },
  });

  function turnOffAuthentication() {
    return {
      title: t("authentication.turnOffTitle"),
      description: t("authentication.turnOffDescription"),
      confirmLabel: t("authentication.turnOffConfirm"),
      cancelLabel: t("cancel"),
    };
  }

  const values = useSelector(form.store, (state) => state.values);
  const unsaved = useSelector(form.store, (state) => !state.isDefaultValue);

  // Settings that changed elsewhere are shown at once when nothing was typed here.
  if (latest !== server && !unsaved && !replacing) {
    setServer(latest);
  }

  // A field that was typed in and set back keeps its old value when the defaults change, so the form is told too.
  useEffect(() => {
    form.reset(valuesOf(server));
  }, [form, server]);

  const submitting = useSelector(form.store, (state) => state.isSubmitting);
  const attempted = useSelector(form.store, (state) => state.submissionAttempts > 0);
  useWarnBeforeLeaving(() => !form.state.isDefaultValue);

  const problems = problemsOf(server, values, { replacing, activeKey: setup.activeKey });
  const ownerChanged = changesPasswordOwner(server, values);
  const passwordShown = !server.passwordSet || !server.passwordUsable || replacing || ownerChanged;
  const stale = latest.version !== server.version || (failure instanceof SdkRequestError && failure.status === 409);
  const locked = submitting || !canChange;

  async function reload() {
    setReloadFailed(false);
    try {
      await queries.refetchQueries({ queryKey: configurationKey }, { throwOnError: true });
    } catch {
      setReloadFailed(true);

      return;
    }
    const fresh = queries.getQueryData<EmailConfiguration>(configurationKey);

    if (fresh) {
      adopt(fresh.server);
    }
  }

  function remove() {
    void confirm({
      title: t("remove.title"),
      description: t("remove.description"),
      confirmLabel: t("remove.confirm"),
      cancelLabel: t("cancel"),
      pendingLabel: t("remove.removing"),
      onConfirm: async () => {
        const result = await sdk.email.remove({ version: server.version });

        if (!result.ok && result.status === 409) {
          setFailure(new SdkRequestError(result.status, result.requestId));

          return;
        }
        const next = unwrapSdkResult(result).data;
        keep(next);
        adopt(next);
        setNotice("removed");
      },
      failure: (error) => ({ title: errorText(error, t("remove.failed")) ?? t("remove.failed") }),
    });
  }

  function text(
    name: Exclude<keyof EmailValues, "transport">,
    attributes: { type?: string; autoComplete?: string; required?: boolean },
  ) {
    const problem = attempted ? problems.get(name) : undefined;

    return (
      <div className="space-y-1">
        <Label htmlFor={"email-" + name}>{t(`fields.${name}`)}</Label>
        <form.Field name={name}>
          {(field) => (
            <FormInput
              id={"email-" + name}
              type={attributes.type ?? "text"}
              autoComplete={attributes.autoComplete ?? "off"}
              value={field.state.value}
              maxLength={lengths[name]}
              required={attributes.required}
              aria-invalid={!!problem}
              aria-describedby={problem ? "email-" + name + "-problem" : undefined}
              // Read-only and not disabled while saving: a disabled field loses the focus.
              readOnly={!canChange || submitting}
              disabled={name === "password" && !setup.activeKey}
              onChange={(event) => {
                if (name === "port") {
                  portEdited.current = true;
                }
                field.handleChange(event.target.value);
              }}
            />
          )}
        </form.Field>
        {problem && (
          <p id={"email-" + name + "-problem"} role="alert" className="text-sm text-destructive">
            {t(`problems.${problem}`)}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Form form={form} className="space-y-6" noValidate>
        <fieldset className="space-y-4 rounded-lg border p-5">
          <legend className="px-1 font-medium">{t("server.title")}</legend>
          {text("host", { required: true })}
          <div className="grid gap-4 sm:grid-cols-2">
            {text("port", { type: "number", required: true })}
            <div className="space-y-1">
              <Label htmlFor="email-transport">{t("fields.transport")}</Label>
              <form.Field name="transport">
                {(field) => (
                  <Select
                    items={transports.map((value) => ({ value, label: t(`transport.${value}`) }))}
                    value={field.state.value}
                    disabled={locked}
                    onValueChange={(next) => {
                      const transport = next as EmailTransport;

                      field.handleChange(transport);

                      form.setFieldValue(
                        "port",
                        portAfterTransport(form.state.values.port, portEdited.current, transport),
                      );
                    }}
                  >
                    <FormSelectTrigger id="email-transport" className="w-full">
                      <SelectValue />
                    </FormSelectTrigger>
                    <SelectContent>
                      {transports.map((value) => (
                        <SelectItem key={value} value={value}>
                          {t(`transport.${value}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </form.Field>
            </div>
          </div>
        </fieldset>
        <fieldset className="space-y-4 rounded-lg border p-5">
          <legend className="px-1 font-medium">{t("authentication.title")}</legend>
          <p className="text-sm text-muted-foreground">{t("authentication.hint")}</p>
          {text("username", {})}
          {server.passwordSet && !server.passwordUsable && (
            <Alert variant="destructive">
              <AlertTitle>{t("authentication.enterAgain")}</AlertTitle>
            </Alert>
          )}
          {passwordShown && canChange ? (
            <>
              {text("password", {
                type: "password",
                autoComplete: "new-password",
                required: replacing || needsPassword(server, values),
              })}
              {ownerChanged && needsPassword(server, values) && (
                <p className="text-sm text-muted-foreground">{t("authentication.requiredAgain")}</p>
              )}
              {replacing && !ownerChanged && server.passwordUsable && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => {
                    setReplacing(false);
                    setPasswordCleared(false);
                    form.setFieldValue("password", "");
                  }}
                >
                  {t("authentication.keep")}
                </Button>
              )}
            </>
          ) : (
            server.passwordSet && (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm">{t("authentication.passwordSet")}</p>
                {canChange && (
                  <Button type="button" variant="outline" onClick={() => setReplacing(true)}>
                    {t("authentication.replace")}
                  </Button>
                )}
              </div>
            )
          )}
        </fieldset>
        <fieldset className="space-y-4 rounded-lg border p-5">
          <legend className="px-1 font-medium">{t("sender.title")}</legend>
          {text("senderName", { required: true })}
          {text("senderEmail", { type: "email", required: true })}
          {text("replyToEmail", { type: "email" })}
        </fieldset>
        <div className="flex flex-wrap items-center gap-2">
          {canChange && (
            <Button type="submit" disabled={submitting}>
              {submitting ? t("saving") : t("save")}
            </Button>
          )}
          {canRemove && server.host && (
            <Button type="button" variant="destructive-outline" disabled={submitting} onClick={remove}>
              {t("remove.action")}
            </Button>
          )}
        </div>
        {/* Mounted before it has text, so that a screen reader announces what appears in it. */}
        <p role="status" className="text-sm">
          {notice && t(notice)}
        </p>
        {stale ? (
          <Alert variant="destructive">
            <AlertTitle>{t("stale")}</AlertTitle>
            <AlertDescription>
              {reloadFailed && <p>{t("loadFailed")}</p>}
              <Button type="button" variant="outline" onClick={() => void reload()}>
                {t("reload")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          failure !== undefined &&
          !isExpiredSession(failure) && (
            <p role="alert" className="text-sm text-destructive">
              {errorText(
                failure,
                failure instanceof SdkRequestError && failure.status === 422 ? t("refused") : t("saveFailed"),
              )}
              {passwordCleared && " " + t("passwordCleared")}
            </p>
          )
        )}
      </Form>
      <EmailTestSection configuration={configuration} unsaved={unsaved || stale} canSend={canTest} />
    </div>
  );
}
