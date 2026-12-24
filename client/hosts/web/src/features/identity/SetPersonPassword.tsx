"use client";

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
import { useState, type FormEvent } from "react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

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
  const [pending, setPending] = useState(false);
  const [temporary, setTemporary] = useState(true);
  const [error, setError] = useState<"mismatch" | "policy" | "failed">();
  const [success, setSuccess] = useState(false);

  function changeOpen(next: boolean) {
    if (pending) {
      return;
    }

    setOpen(next);
    setError(undefined);
    setTemporary(true);
    if (next) {
      setSuccess(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const form = event.currentTarget;
    const values = new FormData(form);
    const password = String(values.get("password"));
    if (password !== values.get("confirmation")) {
      setError("mismatch");

      return;
    }

    if (password.trim().length === 0 || [...password].length < 15 || new TextEncoder().encode(password).length > 72) {
      setError("policy");

      return;
    }

    setPending(true);
    setError(undefined);
    try {
      unwrapSdkResult(
        await sdk.users.setPassword({
          id,
          currentPassword: String(values.get("currentPassword")),
          password,
          changeRequired: temporary,
        }),
      );

      setSuccess(true);
      setOpen(false);
    } catch {
      setError("failed");
    } finally {
      form.reset();
      setPending(false);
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
          <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
            <div className="grid gap-2">
              <Label htmlFor="admin-password">{t("current")}</Label>
              <Input
                id="admin-password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                disabled={pending}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-password">{t("new")}</Label>
              <Input
                id="new-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                disabled={pending}
              />
              <p className="text-xs text-muted-foreground">{t("policy")}</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirm-password">{t("confirm")}</Label>
              <Input
                id="confirm-password"
                name="confirmation"
                type="password"
                autoComplete="new-password"
                required
                disabled={pending}
              />
            </div>
            <div className="flex items-start gap-3 rounded-lg border p-3">
              <Checkbox
                id="temporary-password"
                checked={temporary}
                onCheckedChange={(checked) => setTemporary(checked === true)}
                disabled={pending}
              />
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
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
