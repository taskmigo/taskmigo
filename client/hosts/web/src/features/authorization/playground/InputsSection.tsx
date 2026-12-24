"use client";

import { Button } from "@taskmigo/ui/Button";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@taskmigo/ui/Table";
import { Check, Copy, Play, Plus, Ticket, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useId, type ReactNode } from "react";
import { DecisionBadge } from "./OutcomeBadge.tsx";
import { PlaygroundSection } from "./PlaygroundSection.tsx";
import { maximumInputs, outcomeOf, type DraftInput, type Expected } from "./playground-inputs.ts";
import type { InputRun } from "./playground-inputs.ts";

export interface InputState {
  input: DraftInput;
  run: InputRun | undefined;
  stale: boolean;
  /** The input could not be tested as it is. */
  broken: boolean;
}

function Verdict({ expected, run }: { expected: Expected | undefined; run: InputRun | undefined }) {
  const t = useTranslations("statementPlayground");
  const actual = run && outcomeOf(run);

  if (!expected || !actual) {
    return;
  }

  return actual === expected ? (
    <Check aria-label={t("asExpected")} className="size-4 text-x-success" />
  ) : (
    <span className="font-medium text-destructive">{t("wrong")}</span>
  );
}

const InputRow = memo(function InputRow({
  input,
  run,
  stale,
  broken,
  selected,
  onSelect,
}: InputState & {
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("statementPlayground");
  const faded = stale ? "opacity-60" : undefined;

  return (
    <TableRow data-state={selected ? "selected" : undefined} className="h-11">
      <TableCell className="pl-3 font-medium whitespace-normal">
        <button
          type="button"
          aria-pressed={selected}
          className="w-full rounded-sm text-left break-words hover:underline focus-visible:underline"
          onClick={() => onSelect(input.id)}
        >
          {input.name || t("unnamed")}
        </button>
      </TableCell>
      <TableCell className={faded}>
        {run?.result.current && <DecisionBadge allowed={run.result.current.allowed} />}
        {broken && <span className="text-destructive">{t("notRun")}</span>}
      </TableCell>
      <TableCell className={faded}>
        {run?.result.withDraft && <DecisionBadge allowed={run.result.withDraft.allowed} />}
      </TableCell>
      <TableCell>{input.expected && <DecisionBadge allowed={input.expected === "allowed"} />}</TableCell>
      <TableCell className={faded}>
        <Verdict expected={input.expected} run={run} />
      </TableCell>
    </TableRow>
  );
});

/** The cases a draft is tested with, beside the JSON of the selected one. */
export function InputsSection({
  states,
  selected,
  running,
  editor,
  onSelect,
  onAdd,
  onChange,
  onDuplicate,
  onRemove,
  onFromTicket,
  onRun,
}: {
  states: readonly InputState[];
  selected: DraftInput;
  running: boolean;
  editor: ReactNode;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onChange: (patch: Partial<Pick<DraftInput, "name" | "expected">>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onFromTicket: () => void;
  onRun: () => void;
}) {
  const t = useTranslations("statementPlayground");
  const nameId = useId();
  const full = states.length >= maximumInputs;

  const wrong = states.filter(({ input, run }) => {
    const actual = run && outcomeOf(run);

    return input.expected && actual && actual !== input.expected;
  }).length;

  const expectedItems = [
    { value: "none", label: t("notSet") },
    { value: "allowed", label: t("decision.allowed") },
    { value: "denied", label: t("decision.denied") },
  ];

  return (
    <PlaygroundSection
      title="Input"
      note={t("inputCount", { count: states.length, wrong })}
      actions={
        <>
          <Button type="button" variant="outline" disabled={full} onClick={onAdd}>
            <Plus /> {t("addInput")}
          </Button>
          <Button type="button" disabled={running} onClick={onRun}>
            <Play /> {t(running ? "running" : "runAll")}
          </Button>
        </>
      }
    >
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0 overflow-hidden rounded-lg border bg-background">
          <Table>
            <TableHeader className="bg-accent">
              <TableRow>
                <TableHead className="pl-3">Input</TableHead>
                <TableHead>{t("columns.current")}</TableHead>
                <TableHead>{t("columns.withDraft")}</TableHead>
                <TableHead>{t("columns.expected")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("columns.verdict")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {states.map((state) => (
                <InputRow
                  key={state.input.id}
                  {...state}
                  selected={state.input.id === selected.id}
                  onSelect={onSelect}
                />
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex min-w-40 flex-1 flex-col gap-1.5">
              <Label htmlFor={nameId}>{t("inputName")}</Label>
              <FormInput
                id={nameId}
                maxLength={200}
                value={selected.name}
                onChange={(event) => onChange({ name: event.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label id={nameId + "-expected"}>{t("columns.expected")}</Label>
              <Select
                items={expectedItems}
                value={selected.expected ?? "none"}
                onValueChange={(value) =>
                  onChange({ expected: value === "allowed" || value === "denied" ? value : undefined })
                }
              >
                <FormSelectTrigger aria-labelledby={nameId + "-expected"} className="w-auto min-w-40">
                  <SelectValue />
                </FormSelectTrigger>
                <SelectContent>
                  {expectedItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {editor}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onFromTicket}>
              <Ticket /> {t("fromTicket")}
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={full} onClick={onDuplicate}>
              <Copy /> {t("duplicate")}
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={states.length === 1} onClick={onRemove}>
              <Trash2 /> {t("remove")}
            </Button>
          </div>
        </div>
      </div>
    </PlaygroundSection>
  );
}
