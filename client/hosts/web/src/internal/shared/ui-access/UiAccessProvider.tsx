"use client";

import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { createContext, use, useCallback, useEffect, useMemo, type ReactNode } from "react";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { UI_MANIFEST_VERSION, type UIResourceFamilyId, type UIResourceId } from "./ui-resources.generated.ts";

const uiAccessKey = "ui-access";

export type UIDecision = "loading" | "allowed" | "denied" | "failed";

interface UIAccess {
  decide: (id: string) => UIDecision;
  /** Some decisions could not be read. */
  failed: boolean;
  /** The server knows other names than this client was built with. */
  outdated: boolean;
  retry: () => void;
}

const UIAccessContext = createContext<UIAccess>({
  decide: () => "denied",
  failed: false,
  outdated: false,
  retry: () => {},
});

const RefreshContext = createContext<() => void>(() => {});

/** Whether the server said that the signed-in User may not ask about this access scope. */
function refused(error: unknown) {
  return error instanceof SdkRequestError && error.status === 403;
}

/** The decisions of one access scope. Without an Organization, those of the Instance. */
function useScopeDecisions(organizationId: string | undefined, enabled: boolean) {
  const connection = useConnection();
  const ready = connection.status === "ready";

  const { data, error, refetch } = useQuery({
    queryKey: [uiAccessKey, organizationId ?? "instance"],
    enabled: ready && enabled,
    // Nothing is kept for later, so what one person or Organization may see is never shown to another.
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: "always",
    queryFn: async ({ signal }) => {
      if (!ready) {
        throw new Error("Workspace is disconnected");
      }

      const answer = unwrapSdkResult(
        await connection.sdk.uiAccess.get(organizationId ? { organizationId } : {}, { signal }),
      ).data;

      return { allowed: new Set(answer.allowed), version: answer.manifestVersion };
    },
  });

  const lost = refused(error);

  return useMemo(
    () => ({
      // A read that fails keeps the last answer for this scope; the API refuses anyway.
      allowed: lost ? new Set<string>() : data?.allowed,
      version: data?.version,
      failed: !data && !!error && !lost,
      retry: () => void refetch(),
    }),
    [data, error, lost, refetch],
  );
}

/** Knows which protected parts the signed-in User may see in the Instance and in the selected Organization. */
export function UIAccessProvider({
  organizationId,
  settled,
  children,
}: {
  organizationId: string;
  /** Whether it is settled which Organization the workspace is in. */
  settled: boolean;
  children: ReactNode;
}) {
  const client = useQueryClient();
  const instance = useScopeDecisions(undefined, true);
  const organization = useScopeDecisions(organizationId, settled);

  const refresh = useCallback(() => void client.invalidateQueries({ queryKey: [uiAccessKey] }), [client]);
  const pathname = usePathname();

  // Opening another page reads the decisions again.
  useEffect(() => {
    refresh();
  }, [pathname, refresh]);

  const access = useMemo<UIAccess>(() => {
    const scopes = [instance, organization];

    return {
      decide: (id) => {
        if (scopes.some((scope) => scope.allowed?.has(id))) {
          return "allowed";
        }
        if (scopes.some((scope) => !scope.allowed && !scope.failed)) {
          return "loading";
        }

        return scopes.some((scope) => scope.failed) ? "failed" : "denied";
      },
      failed: scopes.some((scope) => scope.failed),
      outdated: scopes.some((scope) => scope.version !== undefined && scope.version !== UI_MANIFEST_VERSION),
      retry: () => {
        for (const scope of scopes) {
          scope.retry();
        }
      },
    };
  }, [instance, organization]);

  return (
    <RefreshContext value={refresh}>
      <UIAccessContext value={access}>
        <UIAccessRefresher />
        {children}
      </UIAccessContext>
    </RefreshContext>
  );
}

/** Reads the decisions again after a change or a refusal that is seen by the nearest query cache. */
export function UIAccessRefresher({ children }: { children?: ReactNode }) {
  const client: QueryClient = useQueryClient();
  const refresh = use(RefreshContext);

  useEffect(() => {
    const mutations = client.getMutationCache().subscribe((event) => {
      if (event.type !== "updated") {
        return;
      }
      if (event.action.type === "success" || (event.action.type === "error" && refused(event.action.error))) {
        refresh();
      }
    });

    const queries = client.getQueryCache().subscribe((event) => {
      // A refusal of the decisions themselves must not ask for them again, or it would never stop.
      const other = event.query.queryKey[0] !== uiAccessKey;
      if (other && event.type === "updated" && event.action.type === "error" && refused(event.action.error)) {
        refresh();
      }
    });

    return () => {
      mutations();
      queries();
    };
  }, [client, refresh]);

  return children;
}

export function useUIAccessState() {
  return use(UIAccessContext);
}

/** Whether the signed-in User may see a protected part that has no element of its own, such as a menu entry. */
export function useUIAccess(id: UIResourceId): UIDecision {
  return use(UIAccessContext).decide(id);
}

/** Tells which members of a family, such as custom Fields, may be shown. */
export function useUIFamilyAccess(family: UIResourceFamilyId): (member: string) => boolean {
  const { decide } = use(UIAccessContext);

  return useCallback((member: string) => decide(`${family}.${member}`) === "allowed", [decide, family]);
}
