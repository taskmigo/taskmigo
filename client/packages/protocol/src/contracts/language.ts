import { z } from "zod";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";
import { defineService } from "#/define-service.ts";

const field = z.object({
  path: z.string(),
  reference: z.string(),
  valueType: z.string(),
  nullable: z.boolean(),
  sortable: z.boolean(),
  operators: z.array(z.string()),
});

const completion = z
  .object({
    label: z.string(),
    detail: z.string(),
    insertText: z.string(),
    start: z.number().int().nonnegative(),
    end: z.number().int().nonnegative(),
  })
  .refine(({ start, end }) => start <= end);

const diagnostic = z.object({
  category: z.string(),
  message: z.string(),
  span: z
    .object({
      startLine: z.number().int(),
      startColumn: z.number().int(),
      endLine: z.number().int(),
      endColumn: z.number().int(),
    })
    .nullish(),
});

export type LanguageNode = {
  kind: string;
  label: string;
  children: LanguageNode[];
};

const node: z.ZodType<LanguageNode> = z.lazy(() =>
  z.object({ kind: z.string(), label: z.string(), children: z.array(node) }),
);

export const languageContext = z.enum([
  "tickets.list",
  "identity.users.list",
  "identity.groups.list",
  "access-control.roles.list",
  "access-control.statements.list",
]);
export type LanguageContext = z.infer<typeof languageContext>;

const languageAnalysisInput = z
  .strictObject({
    context: languageContext,
    source: z.string().max(16_000),
    cursor: z.number().int().nonnegative(),
  })
  .refine(({ source, cursor }) => cursor <= source.length);

const analysis = z.object({
  valid: z.boolean(),
  fields: z.array(field),
  completions: z.array(completion),
  diagnostics: z.array(diagnostic),
  tree: node.nullish(),
});

export type LanguageField = z.infer<typeof field>;
export type LanguageCompletion = z.infer<typeof completion>;
export const languageAnalysisEnvelope = resourceEnvelope(analysis);

export const languageContract = defineService({
  analyze: { input: languageAnalysisInput, output: httpResult(languageAnalysisEnvelope) },
});
