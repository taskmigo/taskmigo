import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult } from "#/contracts/resource.ts";

const zoneEntry = z.object({
  id: z.string(),
  offset: z.string(),
  standardOffset: z.string(),
  daylightSaving: z.boolean(),
  fixedOffset: z.boolean(),
});

export const timeZoneCatalog = z.object({
  tzdbVersion: z.string(),
  referenceInstant: z.string(),
  timezones: z.array(zoneEntry),
});

export const timeZonePreference = z.object({
  timeZone: z.string(),
  effectiveTimeZone: z.string(),
  unavailable: z.boolean(),
  editable: z.boolean(),
  tzdbVersion: z.string(),
  referenceInstant: z.string(),
  offset: z.string(),
  localTime: z.string(),
});

const instantSchema = z.object({ instant: z.string(), localTime: z.string(), offset: z.string() });
const occurrenceSchema = z.object({ instant: z.string(), offset: z.string() });

export const timeZoneConversion = z.object({
  tzdbVersion: z.string(),
  instants: z.array(instantSchema),
  localTimes: z.array(z.object({ localTime: z.string(), occurrences: z.array(occurrenceSchema) })),
  dates: z.array(
    z.object({
      date: z.string(),
      start: z.string(),
      endExclusive: z.string(),
      startOffset: z.string(),
      endOffset: z.string(),
    }),
  ),
});

export type TimeZoneCatalog = z.infer<typeof timeZoneCatalog>;
export type TimeZonePreference = z.infer<typeof timeZonePreference>;
export type ZonedInstant = z.infer<typeof instantSchema>;

export const timeZoneConversionInput = z
  .strictObject({
    timeZone: z.string().min(1).max(128),
    instants: z.array(z.string().min(1).max(64)).max(500).optional(),
    localTimes: z.array(z.string().min(1).max(64)).max(500).optional(),
    dates: z.array(z.string().min(1).max(32)).max(500).optional(),
  })
  .refine(
    (value) => (value.instants?.length ?? 0) + (value.localTimes?.length ?? 0) + (value.dates?.length ?? 0) <= 500,
  );

export const timeZonesContract = defineService({
  catalog: { output: httpResult(timeZoneCatalog) },
  preference: { output: httpResult(timeZonePreference) },
  setPreference: {
    input: z.strictObject({ timeZone: z.string().min(1).max(128) }),
    output: httpResult(timeZonePreference),
  },
  convert: { input: timeZoneConversionInput, output: httpResult(timeZoneConversion) },
});
