import { use } from "react";
import { SdkContext } from "#/sdk-context.ts";

/** Read the host-owned SDK. Throws when rendered outside SDKProvider. */
export function useSDK() {
  const sdk = use(SdkContext);
  if (sdk === undefined) {
    throw new Error("useSDK must be used within SDKProvider");
  }

  return sdk;
}
