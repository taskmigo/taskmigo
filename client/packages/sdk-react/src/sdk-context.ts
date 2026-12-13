import type { SdkClient } from "@taskmigo/sdk";
import { createContext } from "react";

export const SdkContext = createContext<SdkClient | undefined>(undefined);
