import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";

export const emailTransport = z.enum(["STARTTLS", "TLS"]);

/** The mail server of the Instance as it may be read. Its password is never part of it. */
export const emailServer = z.object({
  version: z.number().int(),
  host: z.string().nullish(),
  port: z.number().int().nullish(),
  transport: emailTransport.nullish(),
  senderName: z.string().nullish(),
  senderEmail: z.string().nullish(),
  replyToEmail: z.string().nullish(),
  username: z.string().nullish(),
  passwordSet: z.boolean(),
  passwordUsable: z.boolean(),
});

export const emailConfiguration = z.object({
  server: emailServer,
  setup: z.object({ broker: z.boolean(), activeKey: z.boolean(), publicAddress: z.boolean() }),
  permissions: z.object({ change: z.boolean(), remove: z.boolean(), test: z.boolean() }),
});

export const emailState = z.enum([
  "QUEUED",
  "SENDING",
  "RETRYING",
  "SENT",
  "FAILED",
  "UNKNOWN",
  "CANCELLED",
  "EXPIRED",
]);

export const emailTest = z.object({
  id: z.string(),
  recipientEmail: z.string().nullish(),
  state: emailState,
  reason: z.string().nullish(),
  requestedAt: z.string(),
  nextAttemptAt: z.string().nullish(),
  earlierConfiguration: z.boolean(),
});

export const emailTestStatus = z.object({ test: emailTest.nullish(), suggestedEmail: z.string().nullish() });

export const emailConfigurationEnvelope = resourceEnvelope(emailConfiguration);
export const emailServerEnvelope = resourceEnvelope(emailServer);
export const emailTestStatusEnvelope = resourceEnvelope(emailTestStatus);
export const emailTestEnvelope = resourceEnvelope(emailTest);

export const emailServerInput = z.strictObject({
  version: z.number().int().nonnegative(),
  host: z.string(),
  port: z.number().int().min(1).max(65_535),
  transport: emailTransport,
  senderName: z.string(),
  senderEmail: z.string(),
  replyToEmail: z.string().optional(),
  username: z.string().optional(),
  password: z.string().optional(),
});

export const emailTestInput = z.strictObject({
  version: z.number().int().nonnegative(),
  recipientEmail: z.string(),
  language: z.string(),
});

export const emailContract = defineService({
  get: { output: httpResult(emailConfigurationEnvelope) },
  save: { input: emailServerInput, output: httpResult(emailServerEnvelope) },
  remove: {
    input: z.strictObject({ version: z.number().int().nonnegative() }),
    output: httpResult(emailServerEnvelope),
  },
  getTest: { output: httpResult(emailTestStatusEnvelope) },
  sendTest: { input: emailTestInput, output: httpResult(emailTestEnvelope) },
});

export type EmailServer = z.infer<typeof emailServer>;
export type EmailServerInput = z.infer<typeof emailServerInput>;
export type EmailConfiguration = z.infer<typeof emailConfiguration>;
export type EmailTest = z.infer<typeof emailTest>;
export type EmailTestStatus = z.infer<typeof emailTestStatus>;
export type EmailState = z.infer<typeof emailState>;
export type EmailTransport = z.infer<typeof emailTransport>;
