import {
  timeZoneCatalog,
  timeZonePreference,
  timeZoneConversion,
  type HandlerInput,
  type timeZonesContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";

/** Authoritative backend zone operations; the Kernel owns fixed routes and transport. */
export class TimeZones implements ContractHandler<typeof timeZonesContract> {
  catalog(_input: unknown, { signal }: HandlerContext) {
    return http.get("/timezones", { version: 1, signal, schema: timeZoneCatalog });
  }

  preference(_input: unknown, { signal }: HandlerContext) {
    return http.get("/me/timezone", { version: 1, signal, schema: timeZonePreference });
  }

  setPreference(input: HandlerInput<typeof timeZonesContract.setPreference>, { signal }: HandlerContext) {
    return http.put("/me/timezone", { version: 1, signal, schema: timeZonePreference, body: input });
  }

  convert(input: HandlerInput<typeof timeZonesContract.convert>, { signal }: HandlerContext) {
    return http.postQuery("/timezones/convert", { version: 1, signal, schema: timeZoneConversion, body: input });
  }
}
