import { z } from "zod";

/** Runtime schemas shared by SDK and Kernel for a single versioned operation. */
export interface MethodContract {
  /** Omit for no-input methods; the wire input must then be an empty object. */
  readonly input?: z.ZodType;
  readonly output: z.ZodType;
}

export type ServiceContract = Readonly<Record<string, MethodContract>>;
export type ServiceContracts = Readonly<Record<string, ServiceContract>>;

/** Caller-side input before schema parsing. */
export type MethodInput<M extends MethodContract> = M extends { input: infer I extends z.ZodType }
  ? z.input<I>
  : Record<string, never>;

/** Validated input received by the Kernel handler, after schema transformations. */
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

/** Reject unsafe names before building either side of the transport. */
export function validateServiceContracts(definitions: ServiceContracts) {
  for (const [name, service] of Object.entries(definitions)) {
    validateName(name);
    for (const method of Object.keys(service)) {
      validateName(method);
    }
  }
}

/** Declare and freeze one service while preserving exact method inference. */
export function defineService<const S extends ServiceContract>(service: S): S {
  for (const [name, method] of Object.entries(service)) {
    validateName(name);
    Object.freeze(method);
  }

  return Object.freeze(service);
}
