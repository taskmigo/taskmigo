import { use } from "react";
import { SdkContext } from "#/sdk-context.ts";

export function useSDK() {
  const sdk = use(SdkContext);
  if (sdk === undefined) {
    throw new Error("useSDK must be used within SDKProvider");
  }

  return sdk;
}
