/** The digits of a decimal text and their power of ten, so that 1.50, 15e-1 and 1.5 are the same. Empty for zero. */
function decimal(text: string): string {
  const [, whole = "", fraction = "", exponent = "0"] =
    /^[+-]?(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text.trim()) ?? [];

  const digits = (whole + fraction).replace(/^0+/, "");
  const significant = digits.replace(/0+$/, "");

  return significant && significant + "e" + (Number(exponent) - fraction.length + digits.length - significant.length);
}

/** #680: a browser keeps about 15 digits of a number and silently rounds the rest. */
export function keepsEveryDigit(number: string): boolean {
  return decimal(number) === decimal(String(Number(number)));
}
