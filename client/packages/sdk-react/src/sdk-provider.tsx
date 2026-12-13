import type { SdkClient } from "@taskmigo/sdk";
import type { ReactNode } from "react";
import { SdkContext } from "./sdk-context";

interface SDKProviderProperties {
  sdk: SdkClient;
  children: ReactNode;
}

export function SDKProvider({ sdk, children }: SDKProviderProperties) {
  return <SdkContext value={sdk}>{children}</SdkContext>;
}
