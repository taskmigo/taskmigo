const hour = 3600;
const at = (instant: string) => Date.parse(instant) / 1000;

const rules = {
  UTC: { initialOffset: 0, changes: [] },
  "America/New_York": {
    initialOffset: -5 * hour,
    changes: [
      { at: at("2026-03-08T07:00:00Z"), offset: -4 * hour },
      { at: at("2026-11-01T06:00:00Z"), offset: -5 * hour },
    ],
  },
  "Asia/Ho_Chi_Minh": { initialOffset: 7 * hour, changes: [] },
  "Asia/Kathmandu": { initialOffset: 5.75 * hour, changes: [] },
  "Asia/Tokyo": { initialOffset: 9 * hour, changes: [] },
};

export type TestZone = keyof typeof rules;

export const testZones = Object.entries(rules).map(([name, { initialOffset }]) => ({
  name,
  formerNames: [],
  offset: initialOffset,
}));

/** The settings of an account in this time zone, with the rules that the server sends for it. */
export function settingsIn(timeZone: TestZone) {
  return {
    language: "en",
    themeColor: "indigo",
    timeZone,
    timeZoneRules: { name: timeZone, ...rules[timeZone] },
  } as const;
}
