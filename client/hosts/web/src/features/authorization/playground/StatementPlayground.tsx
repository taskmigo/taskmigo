"use client";

import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { defaultOrganizationId, type PlaygroundDraft } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { getNodeValue } from "jsonc-parser";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { availableOrganizationsQuery } from "#/features/organization/organization-queries.ts";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { CreateStatementDialog } from "./CreateStatementDialog.tsx";
import { DraftSection, type DraftModel } from "./DraftSection.tsx";
import { InputEditor } from "./InputEditor.tsx";
import { InputsSection, type InputState } from "./InputsSection.tsx";
import { inspectInput, locateProblem, readInput } from "./input-document.ts";
import { coveredOperations, findOperation, sampleRequest } from "./operations.ts";
import { useUIResourceOptions } from "../ui-resource-options.ts";
import {
  isStale,
  partSource,
  starterSource,
  ticketSource,
  type DraftInput,
  type InputRun,
} from "./playground-inputs.ts";
import { usePlaygroundOperations, usePlaygroundReferences, useRunPlayground } from "./playground-queries.ts";
import { policyUse } from "./policy-assist.ts";
import { ResultSection } from "./ResultSection.tsx";
import { TicketPicker } from "./TicketPicker.tsx";

/** Places that need no identity. One Project is chosen through the API. */
const otherPlaces = ["instance", "every_organization", "every_project", "everywhere"] as const;

const emptyDraft: DraftModel = {
  effect: "deny",
  scope: "object",
  method: "GET",
  path: "",
  resource: "",
  policy: "",
  roles: [],
  place: defaultOrganizationId,
};

function appliesTo(place: string): NonNullable<PlaygroundDraft["appliesTo"]> {
  const kind = otherPlaces.find((other) => other === place);

  return kind ? { kind } : { kind: "organization", organizationId: place };
}

/** What the server gets. A draft without a target and a condition is not there yet. */
function draftOf({ roles, place, method, path, resource, ...draft }: DraftModel): PlaygroundDraft | undefined {
  const target = draft.scope === "ui" ? resource && { resource } : path && { method, path };

  return target && draft.policy.trim()
    ? {
        ...draft,
        ...target,
        appliesTo: appliesTo(place),
        ...(roles.length > 0 && { roleIds: roles.map(({ id }) => id) }),
      }
    : undefined;
}

const isTicketAction = (path: string) => path.startsWith("/api/v0/tickets");

/** The Organizations that a Statement can apply to, and the other places. */
function usePlaces() {
  const t = useTranslations("statementPlayground");
  const { data: available = [] } = useQuery(availableOrganizationsQuery(useSDK()));

  const organizations = available
    .filter(({ status }) => status === "ACTIVE")
    .map(({ id, name }) => ({ value: id, label: t("appliesTo.organization", { name }) }));

  return {
    names: new Map(available.map(({ id, name }) => [id, name])),
    places: [
      ...(organizations.some(({ value }) => value === defaultOrganizationId)
        ? []
        : [{ value: defaultOrganizationId, label: t("appliesTo.defaultOrganization") }]),
      ...organizations,
      ...otherPlaces.map((value) => ({ value, label: t(`appliesTo.${value}`) })),
    ],
  };
}

let created = 0;
const nextId = () => "input-" + ++created;

/** Try a draft Statement against made-up or real cases before it affects anyone. */
export function StatementPlayground() {
  const t = useTranslations("statementPlayground");
  const { open } = useDialogs();
  const errorText = useErrorText();
  const canCreate = useShown(changeActions.createStatement);
  const sdk = useSDK();
  const [model, setModel] = useState(emptyDraft);
  const { places, names } = usePlaces();
  const { organizationId } = appliesTo(model.place);
  // Work without a chosen Organization belongs to the default one.
  const workIn = organizationId ?? defaultOrganizationId;
  const { query: operationsQuery, load: loadOperations } = usePlaygroundOperations(workIn);
  const operations = useMemo(() => operationsQuery.data ?? [], [operationsQuery.data]);
  const parts = useUIResourceOptions([undefined, workIn]);

  /** Where a part is decided: one of an Organization or of its work in the Organization of the draft, or the default one. */
  const decidesPart = (resource: string) => {
    const part = parts.find(({ id }) => id === resource);

    if (part) {
      return part.context === "organization" || part.context === "work" ? workIn : undefined;
    }

    return organizationId;
  };

  const [inputs, setInputs] = useState<readonly DraftInput[]>(() => [
    { id: nextId(), name: t("inputNumber", { number: 1 }), source: starterSource(""), expected: undefined },
  ]);

  // What was there at the start, or when the last Statement was created from this page.
  const [kept, setKept] = useState({ model, inputs });
  useWarnBeforeLeaving(() => JSON.stringify(kept) !== JSON.stringify({ model, inputs }));
  const [selectedId, setSelectedId] = useState(inputs[0]?.id);
  const [runs, setRuns] = useState<ReadonlyMap<string, InputRun>>(new Map());
  const [refused, setRefused] = useState<{ draft: PlaygroundDraft | undefined; error: string }>();
  // Inputs of the last run. One that is still being written is not reported as incomplete.
  const [attempted, setAttempted] = useState<ReadonlySet<string>>(new Set());
  const [announcement, setAnnouncement] = useState("");
  const mutation = useRunPlayground();

  // Stable, so that typing in an input does not render the draft again.
  const changeDraft = useCallback(
    (patch: Partial<DraftModel>) => setModel((current) => ({ ...current, ...patch })),
    [],
  );

  const draft = useMemo(() => draftOf(model), [model]);
  const use = useMemo(() => policyUse(model.policy), [model.policy]);
  const selected = inputs.find(({ id }) => id === selectedId) ?? inputs[0];
  const document = useMemo(() => readInput(selected?.source ?? ""), [selected?.source]);

  const { method, path, resource } = document.input ?? {};

  const selection = method && path ? findOperation(operations, method, path)?.organization : undefined;

  const operationPlace =
    selection && selection !== "NONE" ? (selection === "DEFAULT" ? workIn : organizationId) : undefined;

  const { catalog, lookups, template, nameTemplate } = usePlaygroundReferences(document.template, {
    organizationId: workIn,
    decidedIn: resource ? decidesPart(resource) : operationPlace,
  });

  if (!selected) {
    return;
  }

  const run = runs.get(selected.id);
  const stale = run !== undefined && isStale(run, selected.source, draft);
  const knowledge = { operations, catalog, template, resources: parts };

  const found = inspectInput(document, knowledge).filter(
    ({ code }) => attempted.has(selected.id) || code !== "missingKey",
  );

  const reported = run && run.source === selected.source ? run.result.problems : [];

  const issues = [
    ...found,
    ...reported
      .map((problem) => locateProblem(document, problem))
      .filter((problem) => found.every(({ code, from }) => code !== problem.code || from !== problem.from)),
  ];

  const states: InputState[] = inputs.map((input) => {
    const latest = runs.get(input.id);

    return {
      input,
      run: latest,
      stale: latest !== undefined && isStale(latest, input.source, draft),
      broken:
        attempted.has(input.id) &&
        (readInput(input.source).input === undefined || (latest?.result.problems.length ?? 0) > 0),
    };
  });

  const change = (id: string, patch: Partial<DraftInput>) =>
    setInputs((current) => current.map((input) => (input.id === id ? { ...input, ...patch } : input)));

  function add(source: string, name = t("inputNumber", { number: inputs.length + 1 })) {
    const input: DraftInput = { id: nextId(), name, source, expected: undefined };
    setInputs((current) => [...current, input]);
    setSelectedId(input.id);
  }

  async function runAll() {
    setAttempted(new Set(inputs.map(({ id }) => id)));
    setAnnouncement("");

    const runnable = inputs.flatMap(({ id, source }) => {
      const { input } = readInput(source);

      if (!input) {
        return [];
      }

      const { method, path, resource } = input;
      const operation = method && path ? findOperation(operations, method, path) : undefined;
      const governed = operation && operation.organization !== "NONE" ? organizationId : undefined;
      const decided = resource ? decidesPart(resource) : governed;

      return [{ id, source, input: { ...input, ...(decided && { organizationId: decided }) } }];
    });

    if (runnable.length === 0) {
      return;
    }

    const answer = await mutation
      .mutateAsync({ ...(draft && { draft }), inputs: runnable.map(({ input }) => input) })
      // The page shows the error of the mutation; the previous results stay.
      .catch(() => {});

    if (!answer) {
      return;
    }

    setRefused(answer.draftError ? { draft, error: answer.draftError } : undefined);

    setRuns(
      new Map(
        runnable.flatMap(({ id, source }, index) => {
          const result = answer.results[index];

          return result ? [[id, { source, draft, result, statements: answer.statements }] as const] : [];
        }),
      ),
    );
  }

  async function fillFromTicket(id: string) {
    // The picker can open before the actions are there.
    const actions = await loadOperations();
    const detail = unwrapSdkResult(await sdk.tickets.get({ id, organizationId: workIn })).data;
    const { input: current, root } = readInput(selected?.source ?? "");
    const edited = (root && (getNodeValue(root) as { user?: unknown } | undefined)) ?? {};
    const covered = coveredOperations(actions, model);

    const operation =
      (current?.method &&
        current.path &&
        isTicketAction(current.path) &&
        findOperation(actions, current.method, current.path)) ||
      covered.find(({ path, attributes }) => isTicketAction(path) && attributes.length > 0) ||
      actions.find(({ path, attributes }) => isTicketAction(path) && attributes.length > 0);

    if (!operation || !selected) {
      return false;
    }

    const name = await nameTemplate(detail.ticket.ticketTypeId, detail.template.version);
    const [method] = sampleRequest(operation).split(" ");

    change(selected.id, {
      source: ticketSource(detail, operation.attributes, {
        // Keeps a made-up User as it is written.
        user: edited.user ?? "",
        request: `${method} ${operation.path.replace(/\{[^/{}]+\}/, detail.ticket.id)}`,
        template: name,
      }),
    });

    return true;
  }

  async function createStatement() {
    if (!draft) {
      return;
    }

    const code = await open(CreateStatementDialog, {
      draft,
      roleNames: model.roles.map(({ displayName }) => displayName),
    });

    if (code) {
      setKept({ model, inputs });
      setAnnouncement(t("created", { code }));
    }
  }

  const failure = errorText(operationsQuery.error ?? mutation.error);
  const draftError = refused && JSON.stringify(refused.draft) === JSON.stringify(draft) ? refused.error : undefined;

  return (
    <section className="space-y-6">
      <ListHeading
        title={t("title")}
        description={t("subtitle")}
        action={
          canCreate && (
            <Button type="button" disabled={!draft || draftError !== undefined} onClick={() => void createStatement()}>
              {t("createStatement")}
            </Button>
          )
        }
      />
      <p role="status" className="text-sm text-x-success empty:hidden">
        {announcement}
      </p>
      {failure && (
        <Alert variant="destructive">
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      <DraftSection
        draft={model}
        error={draftError}
        places={places}
        testedIn={organizationId && names.get(organizationId)}
        operations={operations}
        parts={parts}
        catalog={catalog}
        onChange={changeDraft}
      />
      <InputsSection
        states={states}
        selected={selected}
        running={mutation.isPending}
        editor={
          <InputEditor
            key={selected.id}
            name={selected.name}
            document={document}
            issues={issues}
            context={{ ...knowledge, draft: model, use }}
            lookups={lookups}
            onChange={(source) => change(selected.id, { source })}
          />
        }
        onSelect={setSelectedId}
        onAdd={() => {
          if (model.scope === "ui") {
            add(partSource(parts.some(({ id }) => id === model.resource) ? model.resource : ""));

            return;
          }

          const [first] = coveredOperations(operations, model);
          add(starterSource(first ? sampleRequest(first) : ""));
        }}
        onChange={(patch) => change(selected.id, patch)}
        onDuplicate={() => add(selected.source, t("copyOf", { name: selected.name }))}
        onRemove={() => {
          const index = inputs.findIndex(({ id }) => id === selected.id);
          setInputs(inputs.filter(({ id }) => id !== selected.id));
          setSelectedId((inputs[index + 1] ?? inputs[index - 1])?.id);
        }}
        onFromTicket={() => void open(TicketPicker, { organizationId: workIn, onPick: fillFromTicket })}
        onRun={() => void runAll()}
      />
      {run?.result.current && (
        <ResultSection key={selected.id} name={selected.name || t("unnamed")} run={run} stale={stale} />
      )}
    </section>
  );
}
