import { z } from "zod";

export interface MethodContract {
  readonly input?: z.ZodType;
  readonly output: z.ZodType;
}

export type ServiceContract = Readonly<Record<string, MethodContract>>;
export type ServiceContracts = Readonly<Record<string, ServiceContract>>;

export type MethodInput<M extends MethodContract> = M extends { input: infer I extends z.ZodType }
  ? z.input<I>
  : Record<string, never>;

export type HandlerInput<M extends MethodContract> = M extends { input: infer I extends z.ZodType }
  ? z.output<I>
  : Record<string, never>;

export type MethodOutput<M extends MethodContract> = z.output<M["output"]>;

export const emptyInputSchema = z.strictObject({});

const reservedNames = new Set(["prototype", "then", "close", "onTerminated", "sdk"]);

function validateName(name: string) {
  if (!/^[a-z][a-zA-Z0-9]{0,63}$/.test(name) || reservedNames.has(name) || Object.hasOwn(Object.prototype, name)) {
    throw new TypeError("Invalid or reserved service contract name: " + name);
  }
}

export function validateServiceContracts(definitions: ServiceContracts) {
  for (const [name, service] of Object.entries(definitions)) {
    validateName(name);
    for (const method of Object.keys(service)) {
      validateName(method);
    }
  }
}

export function defineService<const S extends ServiceContract>(service: S): S {
  for (const [name, method] of Object.entries(service)) {
    validateName(name);
    Object.freeze(method);
  }

  return Object.freeze(service);
}
