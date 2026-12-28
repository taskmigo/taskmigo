"use client";

import type { QueryClient } from "@tanstack/react-query";
import { createContext } from "react";

/**
 * The cache of data that belongs to no Organization, such as the settings of the account. It is missing where the
 * nearest cache is this one.
 */
export const SharedQueryClientContext = createContext<QueryClient | undefined>(undefined);
