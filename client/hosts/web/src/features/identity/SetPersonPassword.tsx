"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { Input } from "@taskmigo/ui/Input";
import { Label } from "@taskmigo/ui/Label";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import { KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { Form } from "#/internal/shared/Form.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

const emptyPassword = { password: "", confirmation: "", temporary: true };

function passwordProblem({ value: { password, confirmation } }: { value: typeof emptyPassword }) {
  if (password !== confirmation) {
    return "mismatch";
  }

  return password.trim().length === 0 || [...password].length < 15 || new TextEncoder().encode(password).length > 72
    ? "policy"
    : undefined;
}

export function SetPersonPassword({ id, name }: { id: string; name: string }) {
  const t = useTranslations("people.password");
  const sdk = useSDK();

  const permission = useQuery({
    queryKey: ["users", id, "password-permission"],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.users.passwordPermission({ id }, { signal })),
  });

  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [success, setSuccess] = useState(false);

  const form = useForm({
    defaultValues: emptyPassword,
    validators: { onSubmit: passwordProblem },
    listeners: { onChange: () => setFailed(false) },
    // Not a mutation, because the query client would keep the password after the dialog is closed.
    onSubmit: async ({ value: { password, temporary } }) => {
      setFailed(false);

      try {
        unwrapSdkResult(await sdk.users.setPassword({ id, password, changeRequired: temporary }));
        setSuccess(true);
        setOpen(false);
        form.reset();
      } catch {
        setFailed(true);
        form.resetField("password");
        form.resetField("confirmation");
      }
    },
  });

  const pending = useSelector(form.store, (state) => state.isSubmitting);
  const problem = useSelector(form.store, (state) => state.errorMap.onSubmit);
  const error = failed ? "failed" : problem;

  useWarnBeforeLeaving(() => open && !form.state.isDefaultValue);

  function changeOpen(next: boolean) {
    if (pending) {
      return;
    }

    setOpen(next);
    setFailed(false);
    form.reset();
    if (next) {
      setSuccess(false);
    }
  }

  if (!permission.isSuccess) {
    return;
  }

  return (
    <>
      <Button variant="outline" className="w-full sm:w-auto" onClick={() => changeOpen(true)}>
        <KeyRound />
        {t("title")}
      </Button>
      {success && (
        <p role="status" className="w-full text-sm text-muted-foreground">
          {t("success")}
        </p>
      )}
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description", { name })}</DialogDescription>
          </DialogHeader>
          <Form form={form} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="new-password">{t("new")}</Label>
              <form.Field name="password">
                {(field) => (
                  <Input
                    id="new-password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={pending}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                )}
              </form.Field>
              <p className="text-xs text-muted-foreground">{t("policy")}</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirm-password">{t("confirm")}</Label>
              <form.Field name="confirmation">
                {(field) => (
                  <Input
                    id="confirm-password"
                    name="confirmation"
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={pending}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                )}
              </form.Field>
            </div>
            <div className="flex items-start gap-3 rounded-lg border p-3">
              <form.Field name="temporary">
                {(field) => (
                  <Checkbox
                    id="temporary-password"
                    checked={field.state.value}
                    onCheckedChange={(checked) => field.handleChange(checked === true)}
                    disabled={pending}
                  />
                )}
              </form.Field>
              <div className="grid gap-1">
                <Label htmlFor="temporary-password">{t("temporary")}</Label>
                <p className="text-sm text-muted-foreground">{t("temporaryHelp")}</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">{t("warning")}</p>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{t(error)}</AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={() => changeOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? t("saving") : t("title")}
              </Button>
            </DialogFooter>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
