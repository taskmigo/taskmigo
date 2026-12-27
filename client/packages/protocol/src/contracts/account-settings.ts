import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";
import { sortOrder } from "#/contracts/ticket-discussions.ts";

/** `provider` follows the language reported by the sign-in provider. */
export const languagePreference = z.enum(["provider", "en", "vi", "ja"]);
export const themeColor = z.enum(["indigo", "blue"]);

/** The UTC offsets of one time zone in seconds. Each change applies from its epoch second, and the last one stays. */
export const timeZoneRules = z.object({
  name: z.string(),
  initialOffset: z.number().int(),
  changes: z.array(z.object({ at: z.number().int(), offset: z.number().int() })),
});

export const accountSettings = z.object({
  language: languagePreference,
  themeColor,
  /** The time zone the user chose, or null until they choose one. */
  timeZone: z.string().nullable(),
  /** The rules that apply: UTC when no supported time zone is chosen. */
  timeZoneRules,
  commentOrder: sortOrder,
  discussionOrder: sortOrder,
});

export const accountSettingsEnvelope = resourceEnvelope(accountSettings);

/** A time zone the user can choose, with its offset in seconds at the moment of the request. */
export const timeZoneOption = z.object({
  name: z.string(),
  formerNames: z.array(z.string()),
  offset: z.number().int(),
});

export const timeZoneListEnvelope = resourceEnvelope(z.array(timeZoneOption));

/** Only the settings that are present change; omitted settings stay as they are. */
export const accountSettingsChange = z
  .strictObject({
    language: languagePreference.optional(),
    themeColor: themeColor.optional(),
    timeZone: z.string().min(1).max(64).optional(),
    commentOrder: sortOrder.optional(),
    discussionOrder: sortOrder.optional(),
  })
  .refine((change) => Object.keys(change).length > 0, "Change at least one setting");

export type AccountSettings = z.infer<typeof accountSettings>;
export type TimeZoneOption = z.infer<typeof timeZoneOption>;
export type AccountSettingsChange = z.infer<typeof accountSettingsChange>;

export const accountSettingsContract = defineService({
  get: { output: httpResult(accountSettingsEnvelope) },
  timeZones: { output: httpResult(timeZoneListEnvelope) },
  change: { input: accountSettingsChange, output: httpResult(accountSettingsEnvelope) },
});
