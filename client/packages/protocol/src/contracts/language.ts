import { z } from "zod";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";
import { languageMessage } from "#/contracts/language-session.ts";
import { defineService } from "#/define-service.ts";

const field = z.object({
  path: z.string(),
  reference: z.string(),
  valueType: z.string(),
  nullable: z.boolean(),
  sortable: z.boolean(),
  operators: z.array(z.string()),
});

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

const contextInput = z.strictObject({ context: languageContext });
const revision = z.string().regex(/^[a-f0-9]{64}$/);

const analysis = z.object({
  schemaRevision: revision,
  valid: z.boolean(),
  diagnostics: z.array(diagnostic),
  tree: node.nullish(),
});

export type LanguageField = z.infer<typeof field>;
export const languageAnalysisEnvelope = resourceEnvelope(analysis);
export const languageSchemaEnvelope = resourceEnvelope(z.object({ revision, fields: z.array(field) }));

const session = z.strictObject({ session: z.uuid() });

export const languageContract = defineService({
  schema: { input: contextInput, output: httpResult(languageSchemaEnvelope) },
  analyze: {
    input: contextInput.extend({ source: z.string().max(16_000) }),
    output: httpResult(languageAnalysisEnvelope),
  },
  openLocalSession: { output: session },
  sendLocalMessage: { input: session.extend({ message: languageMessage }), output: z.undefined() },
  receiveLocalMessage: { input: session, output: languageMessage.optional() },
  disposeLocalSession: { input: session, output: z.undefined() },
});
