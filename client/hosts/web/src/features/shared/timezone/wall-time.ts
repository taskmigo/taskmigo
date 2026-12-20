/** Format a Java-resolved wall time using UTC only as a locale formatting coordinate system. */
export function wallTimeDate(localTime: string): Date {
  return new Date(localTime + "Z");
}
