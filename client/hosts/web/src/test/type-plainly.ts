import { userEvent } from "vitest/browser";

/**
 * Types the keys into a plain date or time input and returns it. Browsers differ in how they move between the parts of
 * these inputs, and WebKit 17.4 on Linux has no parts at all, so what a plain input makes of the keys is what to expect.
 */
export async function typePlainly(type: "date" | "time", value: string, keys: string) {
  const plain = document.createElement("input");
  Object.assign(plain, { type, value, step: "any", required: true });
  document.body.append(plain);
  plain.focus();
  await userEvent.keyboard(keys);
  const result = { value: plain.value, halfTyped: plain.validity.badInput };
  plain.remove();

  return result;
}
