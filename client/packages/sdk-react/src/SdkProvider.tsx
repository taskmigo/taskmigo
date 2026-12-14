import type { SdkClient } from "@taskmigo/sdk";
import type { ReactNode } from "react";
import { SdkContext } from "#/sdk-context.ts";

interface SdkProviderProperties {
  sdk: SdkClient;
  children: ReactNode;
}

export function SdkProvider({ sdk, children }: SdkProviderProperties) {
  return <SdkContext value={sdk}>{children}</SdkContext>;
}
