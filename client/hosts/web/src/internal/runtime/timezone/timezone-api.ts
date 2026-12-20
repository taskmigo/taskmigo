import { z } from "zod";

const zoneEntry = z.object({ id: z.string(), offset: z.string() });

const catalogSchema = z.object({
  tzdbVersion: z.string(),
  referenceInstant: z.string(),
  timezones: z.array(zoneEntry),
});

const preferenceSchema = z.object({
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

const conversionSchema = z.object({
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

export type TimeZoneCatalog = z.infer<typeof catalogSchema>;
export type TimeZonePreference = z.infer<typeof preferenceSchema>;
export type ZonedInstant = z.infer<typeof instantSchema>;

async function request<T>(path: string, schema: z.ZodType<T>, options: RequestInit = {}): Promise<T> {
  const response = await fetch("/api/bff/v1" + path, {
    ...options,
    cache: "no-store",
    headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}) },
  });

  if (!response.ok) {
    throw new Error("Time zone request failed");
  }

  return schema.parse(await response.json());
}

export function fetchTimeZonePreference(signal?: AbortSignal) {
  return request("/me/timezone", preferenceSchema, signal ? { signal } : {});
}

export function saveTimeZonePreference(timeZone: string) {
  return request("/me/timezone", preferenceSchema, { method: "PUT", body: JSON.stringify({ timeZone }) });
}

export function fetchTimeZoneCatalog(signal: AbortSignal) {
  return request("/timezones", catalogSchema, { signal });
}

export function convertTimeZone(
  timeZone: string,
  values: { instants?: string[]; localTimes?: string[]; dates?: string[] },
  signal?: AbortSignal,
) {
  return request("/timezones/convert", conversionSchema, {
    method: "POST",
    body: JSON.stringify({ timeZone, ...values }),
    ...(signal ? { signal } : {}),
  });
}

/** Format a Java-resolved wall time using UTC only as a locale formatting coordinate system. */
export function wallTimeDate(localTime: string): Date {
  return new Date(localTime + "Z");
}
