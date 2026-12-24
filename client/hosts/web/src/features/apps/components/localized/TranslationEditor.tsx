"use client";

import { translationLanguages, type TranslationLanguage } from "@taskmigo/foundation/locale";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, SearchInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Progress } from "@taskmigo/ui/Progress";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@taskmigo/ui/Sheet";
import { ToggleGroup, ToggleGroupItem } from "@taskmigo/ui/ToggleGroup";
import { ArrowLeft, ChevronsUpDown, CircleCheck, Info } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { useMediaQuery } from "#/internal/shared/use-media-query.ts";
import {
  coverage,
  filterLanguages,
  invalidTranslations,
  validLabel,
  withTranslation,
  type CoverageFilter,
  type TranslationTarget,
} from "./translations-model";

const filters = ["all", "incomplete", "complete"] as const satisfies readonly CoverageFilter[];

function Coverage({ targets, language }: { targets: readonly TranslationTarget[]; language: string }) {
  const t = useTranslations("translations");
  const { done, total } = coverage(targets, language);
  const complete = done === total;

  return (
    <span
      className={`flex shrink-0 items-center gap-1 text-xs tabular-nums ${complete ? "text-x-success" : "text-muted-foreground"}`}
    >
      {complete && <CircleCheck aria-hidden="true" className="size-3.5" />}
      <span aria-hidden="true">
        {done}/{total}
      </span>
      <span className="sr-only">{t("translated", { done, total })}</span>
    </span>
  );
}

function LanguageList({
  languages,
  targets,
  selected,
  onSelect,
  search,
  onSearchChange,
  filter,
  onFilterChange,
}: {
  languages: readonly TranslationLanguage[];
  targets: readonly TranslationTarget[];
  selected: string | undefined;
  onSelect: (language: string) => void;
  search: string;
  onSearchChange: (search: string) => void;
  filter: CoverageFilter;
  onFilterChange: (filter: CoverageFilter) => void;
}) {
  const t = useTranslations("translations");
  const viewerLocale = useLocale();
  const matching = filterLanguages(languages, targets, { search, filter, viewerLocale });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <SearchInput
        aria-label={t("search")}
        placeholder={t("searchPlaceholder")}
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      <ToggleGroup aria-label={t("filterLabel")} value={filter} onValueChange={onFilterChange}>
        {filters.map((value) => (
          <ToggleGroupItem key={value} value={value}>
            {t(`filter.${value}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {matching.length === 0 && (
        <p role="status" className="px-2 text-sm text-muted-foreground">
          {t("noLanguages")}
        </p>
      )}
      {/* The padding keeps the focus rings of the first and last rows inside the scroll area. */}
      <ul aria-label={t("languages")} className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
        {matching.map((language) => (
          <li key={language.id} className="border-b last:border-b-0">
            <button
              type="button"
              aria-current={language.id === selected || undefined}
              onClick={() => onSelect(language.id)}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:bg-accent aria-[current=true]:font-medium aria-[current=true]:text-accent-foreground"
            >
              <span lang={language.id} dir="auto" className="min-w-0 break-words">
                {language.name}
              </span>
              <Coverage targets={targets} language={language.id} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TranslationRow({
  target,
  language,
  onChange,
}: {
  target: TranslationTarget;
  language: TranslationLanguage;
  onChange: (text: string) => void;
}) {
  const t = useTranslations("translations");
  const id = useId();
  const text = target.labels[language.id] ?? "";
  const missing = !text.trim();
  const invalid = !missing && !validLabel(text);

  return (
    <div className="grid gap-2 border-b py-3 sm:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] sm:items-start sm:gap-4">
      <Label htmlFor={id} className="flex min-w-0 flex-col items-start gap-0.5 leading-snug font-normal">
        <span
          className={`text-xs break-all text-muted-foreground ${target.optionKey === undefined ? "" : "font-mono"}`}
        >
          {target.optionKey ?? t("english")}
        </span>
        <span className="max-w-full text-sm break-words">{target.labels.en || "—"}</span>
      </Label>
      <div className="min-w-0 space-y-1">
        <FormInput
          id={id}
          lang={language.id}
          dir="auto"
          value={text}
          placeholder={target.labels.en}
          aria-invalid={invalid || undefined}
          aria-describedby={missing || invalid ? id + "-hint" : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {invalid && (
          <p id={id + "-hint"} role="alert" className="text-xs text-destructive">
            {t("tooLong")}
          </p>
        )}
        {missing && (
          <p id={id + "-hint"} className="text-xs text-muted-foreground">
            {t("fallback")}
          </p>
        )}
      </div>
    </div>
  );
}

function LanguageEditor({
  language,
  targets,
  onChange,
}: {
  language: TranslationLanguage;
  targets: readonly TranslationTarget[];
  onChange: (targetId: string, text: string) => void;
}) {
  const t = useTranslations("translations");
  const { done, total } = coverage(targets, language.id);
  const options = targets.filter(({ optionKey }) => optionKey !== undefined);
  const labels = targets.filter(({ optionKey }) => optionKey === undefined);

  const rows = (group: readonly TranslationTarget[]) =>
    group.map((target) => (
      <TranslationRow
        key={target.id}
        target={target}
        language={language}
        onChange={(text) => onChange(target.id, text)}
      />
    ));

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 lang={language.id} className="min-w-0 text-base font-semibold break-words">
            {language.name}
          </h3>
          <Badge variant={coverageVariant(done, total)}>{t("translated", { done, total })}</Badge>
        </div>
        <Progress value={done} max={total} aria-label={t("progress")} />
      </div>
      <section className="space-y-1">
        <h4 className="text-sm font-semibold">{t("fieldLabel")}</h4>
        {rows(labels)}
      </section>
      {options.length > 0 && (
        <section className="space-y-1">
          <h4 className="text-sm font-semibold">{t("optionLabels")}</h4>
          {rows(options)}
        </section>
      )}
      <p className="flex items-start gap-2 rounded-md border bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
        <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
        {t("fallbackNote")}
      </p>
    </div>
  );
}

function coverageVariant(done: number, total: number) {
  if (done === total) {
    return "success";
  }

  return done > 0 ? "warning" : "secondary";
}

/**
 * Edits the optional translations of a field and its ENUM options, one language at a time. Edits stay inside the
 * editor until Done hands them to the enclosing form; Cancel and dismissal drop only them.
 */
export function TranslationEditor({
  open,
  onOpenChange,
  subject,
  targets,
  languages = translationLanguages,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subject: string;
  targets: readonly TranslationTarget[];
  languages?: readonly TranslationLanguage[];
  onDone: (targets: TranslationTarget[]) => void;
}) {
  return (
    // An accidental press outside must not drop staged translations.
    <Sheet open={open} onOpenChange={onOpenChange} disablePointerDismissal>
      <SheetContent size="workspace">
        <EditorSession
          subject={subject}
          initial={targets}
          languages={languages}
          onCancel={() => onOpenChange(false)}
          onDone={(edited) => {
            onDone(edited);
            onOpenChange(false);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}

function EditorSession({
  subject,
  initial,
  languages,
  onCancel,
  onDone,
}: {
  subject: string;
  initial: readonly TranslationTarget[];
  languages: readonly TranslationLanguage[];
  onCancel: () => void;
  onDone: (targets: TranslationTarget[]) => void;
}) {
  const t = useTranslations("translations");
  const wide = useMediaQuery("(min-width: 48rem)");
  const [targets, setTargets] = useState(() => [...initial]);
  const [selected, setSelected] = useState(languages[0]?.id);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CoverageFilter>("all");
  const [picking, setPicking] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const language = languages.find(({ id }) => id === selected);
  const invalid = invalidTranslations(targets, languages);

  const list = (
    <LanguageList
      languages={languages}
      targets={targets}
      selected={selected}
      search={search}
      onSearchChange={setSearch}
      filter={filter}
      onFilterChange={setFilter}
      onSelect={(id) => {
        setSelected(id);
        if (picking) {
          setPicking(false);
          requestAnimationFrame(() => trigger.current?.focus());
        }
      }}
    />
  );

  const editor = language && (
    <LanguageEditor
      key={language.id}
      language={language}
      targets={targets}
      onChange={(targetId, text) =>
        setTargets((current) =>
          current.map((target) =>
            target.id === targetId ? { ...target, labels: withTranslation(target.labels, language.id, text) } : target,
          ),
        )
      }
    />
  );

  if (!wide && picking) {
    return (
      <>
        <SheetHeader className="border-b pr-14">
          <div className="flex items-center gap-1">
            <Button variant="ghost" iconOnly aria-label={t("back")} onClick={() => setPicking(false)}>
              <ArrowLeft aria-hidden="true" />
            </Button>
            <SheetTitle className="text-lg font-semibold">{t("selectLanguage")}</SheetTitle>
          </div>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col p-4">{list}</div>
      </>
    );
  }

  return (
    <>
      <SheetHeader className="border-b pr-14 md:px-6">
        <SheetTitle className="text-lg font-semibold">{t("title")}</SheetTitle>
        <SheetDescription className="break-words">{subject}</SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {wide && <div className="flex min-h-0 w-[270px] shrink-0 flex-col border-r p-4">{list}</div>}
        <div className="min-h-0 min-w-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 md:p-6">
          {!wide && (
            <Button
              ref={trigger}
              variant="outline"
              className="w-full justify-between"
              aria-label={t("changeLanguage", { language: language?.name ?? "" })}
              onClick={() => setPicking(true)}
            >
              <span lang={language?.id}>{language?.name}</span>
              <ChevronsUpDown aria-hidden="true" className="text-muted-foreground" />
            </Button>
          )}
          {editor}
        </div>
      </div>
      <footer className="space-y-2 border-t p-4 md:px-6">
        {invalid[0] && (
          <p role="alert" className="text-sm text-destructive">
            {t("invalid", {
              language: invalid[0].language.name,
              label: invalid[0].target.optionKey ?? t("fieldLabel"),
            })}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" className="max-md:flex-1" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button className="max-md:flex-1" disabled={invalid.length > 0} onClick={() => onDone(targets)}>
            {t("done")}
          </Button>
        </div>
      </footer>
    </>
  );
}
