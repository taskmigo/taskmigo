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

export function defineService<const S extends ServiceContract>(service: S): S {
  return service;
}
