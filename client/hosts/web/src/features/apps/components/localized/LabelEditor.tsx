"use client";

import { translationLanguages, type TranslationLanguage } from "@taskmigo/foundation/locale";
import { Button } from "@taskmigo/ui/Button";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Languages } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { TranslationEditor } from "./TranslationEditor.tsx";
import { startedLanguages, validLabel, type TranslationTarget } from "./translations-model.ts";

/**
 * The mandatory English label of a field with one entry to all its other languages, so the form keeps its size
 * however many languages the product supports. The first target is the field; the rest are its ENUM options.
 */
export function LabelEditor({
  label,
  fieldKey,
  targets,
  languages = translationLanguages,
  disabled = false,
  onChange,
}: {
  /** Names the text. By default it is the label of a field. */
  label?: string;
  fieldKey: string;
  targets: readonly [TranslationTarget, ...TranslationTarget[]];
  languages?: readonly TranslationLanguage[];
  disabled?: boolean;
  onChange: (targets: TranslationTarget[]) => void;
}) {
  const t = useTranslations("translations");
  const id = useId();
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(false);
  const [field, ...options] = targets;
  const english = field.labels.en;
  const invalid = !validLabel(english) && (touched || english !== "");

  return (
    <div className="space-y-4">
      <div className="min-w-0 space-y-2">
        <Label htmlFor={id} className="flex-wrap gap-x-1">
          {label ?? t("fieldLabel")}
          <span className="text-xs font-normal text-muted-foreground">· {t("englishDefault")}</span>
        </Label>
        <FormInput
          id={id}
          value={english}
          required
          lang="en"
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? id + "-error" : undefined}
          onBlur={() => setTouched(true)}
          onChange={(event) => {
            setTouched(true);
            onChange([{ ...field, labels: { ...field.labels, en: event.target.value } }, ...options]);
          }}
        />
        {invalid && (
          <p id={id + "-error"} role="alert" className="text-sm text-destructive">
            {t("labelInvalid")}
          </p>
        )}
      </div>
      <div className="flex items-center gap-3 rounded-md border py-2.5 pr-2.5 pl-3">
        <Languages aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{t("title")}</p>
          <p className="text-xs text-muted-foreground">
            {t("started", { started: startedLanguages(targets, languages), total: languages.length })}
          </p>
        </div>
        <Button variant="outline" disabled={disabled} aria-label={t("manageLabel")} onClick={() => setOpen(true)}>
          {t("manage")}
        </Button>
      </div>
      <TranslationEditor
        open={open}
        onOpenChange={setOpen}
        subject={[english.trim(), fieldKey].filter(Boolean).join(" · ")}
        targets={targets}
        languages={languages}
        onDone={onChange}
      />
    </div>
  );
}
