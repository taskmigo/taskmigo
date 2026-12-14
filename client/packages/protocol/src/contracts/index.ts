import { runtimeContract } from "./runtime";
import { ticketFieldsContract } from "./ticket-fields";

export const contracts = Object.freeze({
  runtime: runtimeContract,
  ticketFields: ticketFieldsContract,
});
