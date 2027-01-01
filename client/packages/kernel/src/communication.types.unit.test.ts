import { defineService, runtimeContract } from "@taskmigo/protocol";
import { createClient, createContractClient, type OperationOptions, type SdkClient } from "@taskmigo/sdk";
import { expectTypeOf, test } from "vitest";
import { defineContractHandler, type ContractHandler, type ContractHandlers } from "#/index.ts";
import { Features } from "../../../test/tags";

const ready = runtimeContract.ping.output;

const echo = defineService({
  first: { input: ready.array(), output: ready },
  values: { output: ready.array() },
});

const definitions = { runtime: runtimeContract, echo };

type ExtendedSdk = ReturnType<typeof createContractClient<typeof definitions>>["sdk"];

test("public SDK signatures are inferred without widening", { tags: [Features.Platform] }, () => {
  expectTypeOf<ReturnType<typeof createClient>["sdk"]>().toEqualTypeOf<SdkClient>();

  expectTypeOf<keyof SdkClient>().toEqualTypeOf<
    | "runtime"
    | "accountSettings"
    | "language"
    | "organizations"
    | "projects"
    | "projectMembers"
    | "ticketFields"
    | "tickets"
    | "ticketTypes"
    | "ticketDiscussions"
    | "users"
    | "groups"
    | "organizationPeople"
    | "organizationDirectory"
    | "grants"
    | "roles"
    | "statements"
    | "statementPlayground"
    | "aclLogs"
    | "audit"
    | "configuration"
    | "email"
    | "uiAccess"
  >();

  expectTypeOf<keyof SdkClient["language"]>().toEqualTypeOf<
    "analyze" | "schema" | "openLocalSession" | "sendLocalMessage" | "disposeLocalSession"
  >();

  expectTypeOf<keyof SdkClient["ticketFields"]>().toEqualTypeOf<
    "list" | "get" | "create" | "updateLabels" | "archive"
  >();

  expectTypeOf<SdkClient["runtime"]["ping"]>().toEqualTypeOf<(options?: OperationOptions) => Promise<"ready">>();
  expectTypeOf<keyof ExtendedSdk["echo"]>().toEqualTypeOf<"first" | "values">();
  expectTypeOf<ExtendedSdk["echo"]["first"]>().not.toBeAny();

  expectTypeOf<ExtendedSdk["echo"]["first"]>().toEqualTypeOf<
    (input: "ready"[], options?: OperationOptions) => Promise<"ready">
  >();
});

export function rejectInvalidCalls(sdk: SdkClient, extended: ExtendedSdk) {
  // @ts-expect-error Connection ownership belongs to the host.
  sdk.close();
  // @ts-expect-error Termination events belong to the host.
  sdk.onTerminated(() => {});
  // @ts-expect-error Unknown service must fail compilation.
  void sdk.missing.ping();
  // @ts-expect-error Unknown method must fail compilation.
  void sdk.runtime.missing();
  // @ts-expect-error Archive does not accept a simultaneous rename or arbitrary status.
  void sdk.ticketFields.archive({ id: "field-one", label: "Other", status: "ACTIVE" });
  // @ts-expect-error Ticket queries cannot supply arbitrary filter expressions.
  void sdk.tickets.list({ page: 1, pageSize: 20, filterBy: "true" });
  // @ts-expect-error Ticket creation needs the expected Template version.
  void sdk.tickets.create({ ticketTypeId: "type", title: "Title", status: "Open", customFields: {} });
  // @ts-expect-error List input cannot contain an arbitrary endpoint.
  void sdk.users.list({ page: 1, pageSize: 20, path: "/configuration" });
  // @ts-expect-error Pagination is numeric.
  void sdk.groups.list({ page: "1", pageSize: 20 });
  // @ts-expect-error Cancellation options must be native AbortSignal.
  void sdk.runtime.ping({ signal: "invalid" });
  // @ts-expect-error Required input may not be omitted.
  void extended.echo.first();
  // @ts-expect-error Input type is derived from the contract.
  void extended.echo.first([123]);
  // @ts-expect-error No-input method does not accept positional input.
  void extended.echo.values(["ready"]);
}

// @ts-expect-error A class must implement every declared operation.
class IncompleteModule implements ContractHandler<typeof echo> {
  first(): "ready" {
    return "ready";
  }
}

export { IncompleteModule };

export function rejectInvalidHandlers() {
  // @ts-expect-error Missing method is a compilation failure.
  defineContractHandler(echo, { first: () => "ready" });
  // @ts-expect-error Extra method is a compilation failure.
  defineContractHandler(runtimeContract, { ping: () => "ready", extra: () => "ready" });
  // @ts-expect-error Handler output must match the declared schema.
  defineContractHandler(runtimeContract, { ping: () => 123 });
  // @ts-expect-error Handler input must match the validated schema.
  defineContractHandler(echo, { first: (_input: number) => "ready", values: () => ["ready"] });
  // @ts-expect-error Every declared service needs a handler map.
  const incomplete: ContractHandlers<typeof definitions> = { runtime: { ping: () => "ready" } };

  return incomplete;
}
