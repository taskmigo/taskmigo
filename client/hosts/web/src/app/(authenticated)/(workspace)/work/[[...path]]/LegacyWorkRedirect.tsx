"use client";

import { Skeleton } from "@taskmigo/ui/Skeleton";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useOrganizationSelection } from "#/app/_layouts/workspace/OrganizationProvider.tsx";
import { legacyWorkAddress } from "./legacy-work-address.ts";

/** Leads an address from before Organizations were part of the path to the one that names it. */
export function LegacyWorkRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const { available } = useOrganizationSelection();

  useEffect(() => {
    const target = legacyWorkAddress(pathname, search, available);

    if (target) {
      router.replace(target);
    }
  }, [router, pathname, search, available]);

  return <Skeleton aria-hidden="true" className="h-48 w-full" />;
}
