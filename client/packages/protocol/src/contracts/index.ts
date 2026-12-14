import { runtimeContract } from "#/contracts/runtime.ts";
import { ticketFieldsContract } from "#/contracts/ticket-fields.ts";

export const contracts = Object.freeze({
  runtime: runtimeContract,
  ticketFields: ticketFieldsContract,
});
