import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";

/** `provider` follows the language reported by the sign-in provider. */
export const languagePreference = z.enum(["provider", "en", "vi", "ja"]);
export const themeColor = z.enum(["indigo", "blue"]);

export const accountSettings = z.object({ language: languagePreference, themeColor });
export const accountSettingsEnvelope = resourceEnvelope(accountSettings);

/** Only the settings that are present change; omitted settings stay as they are. */
export const accountSettingsChange = z
  .strictObject({ language: languagePreference.optional(), themeColor: themeColor.optional() })
  .refine((change) => Object.keys(change).length > 0, "Change at least one setting");

export type AccountSettings = z.infer<typeof accountSettings>;
export type AccountSettingsChange = z.infer<typeof accountSettingsChange>;

export const accountSettingsContract = defineService({
  get: { output: httpResult(accountSettingsEnvelope) },
  change: { input: accountSettingsChange, output: httpResult(accountSettingsEnvelope) },
});
