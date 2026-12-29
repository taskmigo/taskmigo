"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { useSDK } from "@taskmigo/sdk-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, formLinkVariants } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useAccessPlace } from "#/features/identity/access-resource/access-place.ts";
import { PersonSection } from "#/features/identity/PersonSection.tsx";
import { useWorkPath } from "#/internal/runtime/organization/work-organization.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { Form } from "#/internal/shared/Form.tsx";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { routes } from "#/routes.ts";
import { attributeCatalog } from "./playground/attributes.ts";
import { StatementFields, type StatementText } from "./playground/StatementFields.tsx";
import { useUIResourceOptions } from "./ui-resource-options.ts";

const emptyRule: StatementText & { code: string; description: string } = {
  code: "",
  description: "",
  effect: "allow",
  scope: "request",
  method: "GET",
  path: "",
  resource: "",
  policy: "",
};

const check = ({ value }: { value: typeof emptyRule }) =>
  value.code.trim() && (value.scope === "ui" ? value.resource : value.path) && value.policy.trim()
    ? undefined
    : "blank";

const failures = new Map([
  [400, "rejected"],
  [422, "rejected"],
  [403, "forbidden"],
  [409, "codeTaken"],
] as const);

/**
 * Writes an access rule of the selected Organization. Its administrators cannot use the Statement playground, which shows
 * the Statements of everybody, so the server alone checks the rule.
 */
export function CreateAccessRule() {
  const t = useTranslations("ruleForm");
  const readOnlyNote = useTranslations("accessResources")("readOnlyNote");
  const types = useTranslations("statementPlayground.types");
  const sdk = useSDK();
  const client = useQueryClient();
  const router = useRouter();
  const errorText = useErrorText();
  const recoverSession = useSessionRecovery();
  const { release } = useUnsavedChanges();
  const { organizationId, readOnly } = useAccessPlace();
  const list = useWorkPath()(routes.organizationRules);

  const catalog = useMemo(
    () =>
      attributeCatalog({ fields: [], text: ({ en }) => en ?? "", typeName: (type) => types(type), requiredName: "" }),
    [types],
  );

  const creation = useMutation({
    mutationFn: async ({ method, path, resource, code, description, ...rest }: typeof emptyRule) =>
      unwrapSdkResult(
        await sdk.statements.create({
          ...rest,
          code: code.trim(),
          ...(description.trim() && { description: description.trim() }),
          target: rest.scope === "ui" ? { ui: { resource } } : { api: { method, path } },
        }),
      ),
    onSuccess: async () => client.invalidateQueries({ queryKey: ["statements"] }),
  });

  const pending = creation.isPending || creation.isSuccess;
  const { error } = creation;
  const status = error instanceof SdkRequestError ? error.status : undefined;

  const form = useForm({
    defaultValues: emptyRule,
    validators: { onMount: check, onChange: check },
    onSubmit: ({ value }) =>
      creation.mutate(value, {
        onSuccess: () => {
          release();
          router.push(list);
        },
        onError: (failure) => recoverSession(failure),
      }),
  });

  const { rule, canSubmit } = useSelector(form.store, (state) => ({ rule: state.values, canSubmit: state.canSubmit }));
  const entered = JSON.stringify(rule) !== JSON.stringify(emptyRule);
  const parts = useUIResourceOptions([organizationId], rule.scope === "ui");
  useWarnBeforeLeaving(() => JSON.stringify(form.state.values) !== JSON.stringify(emptyRule));

  function change(patch: Partial<typeof emptyRule>) {
    // Setting a value from outside a field does not reach the form's own listener, so the refusal is cleared here. A
    // save that is running is kept: resetting it would lose its answer and let the rule be sent again.
    if (!pending) {
      creation.reset();
    }

    for (const [field, value] of Object.entries(patch)) {
      form.setFieldValue(field as keyof typeof emptyRule, value);
    }
  }

  // A rule that was being written when the Organization was archived stays on the page.
  if (readOnly && !entered) {
    return (
      <Alert>
        <AlertTitle>{readOnlyNote}</AlertTitle>
      </Alert>
    );
  }

  return (
    <Form form={form} className="space-y-6" aria-label={t("title")}>
      <ListHeading
        title={t("title")}
        description={t("subtitle")}
        action={
          <div className="flex gap-2">
            <Link href={list} data-discards-changes className={formLinkVariants("outline")}>
              {t("cancel")}
            </Link>
            <Button type="submit" disabled={!canSubmit || pending || readOnly}>
              {t(pending ? "adding" : "submit")}
            </Button>
          </div>
        }
      />
      {readOnly && (
        <Alert>
          <AlertTitle>{readOnlyNote}</AlertTitle>
        </Alert>
      )}
      {error && status !== 401 && (
        <Alert variant="destructive">
          <AlertTitle>{t("failed")}</AlertTitle>
          <AlertDescription>{errorText(error, t(failures.get(status as 400) ?? "unconfirmed"))}</AlertDescription>
        </Alert>
      )}
      <PersonSection id="rule-details" title={t("details")}>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="rule-code">
              {t("code")}
              <span className="text-destructive"> *</span>
            </Label>
            <FormInput
              id="rule-code"
              className="font-mono"
              required
              minLength={6}
              maxLength={255}
              spellCheck={false}
              autoComplete="off"
              disabled={pending}
              aria-describedby="rule-code-note"
              value={rule.code}
              onChange={(event) => change({ code: event.target.value })}
            />
            <p id="rule-code-note" className="text-xs text-muted-foreground">
              {t("codeNote")}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="rule-description">{t("description")}</Label>
            <FormInput
              id="rule-description"
              maxLength={1000}
              disabled={pending}
              value={rule.description}
              onChange={(event) => change({ description: event.target.value })}
            />
          </div>
        </div>
      </PersonSection>
      <PersonSection id="rule-text" title={t("rule")}>
        <StatementFields draft={rule} operations={[]} parts={parts} catalog={catalog} onChange={change} />
      </PersonSection>
    </Form>
  );
}
