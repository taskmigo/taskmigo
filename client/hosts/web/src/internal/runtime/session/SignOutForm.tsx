"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useHostShutdown } from "#/internal/runtime/connection/connection-context.ts";

export function SignOutForm({ children, className }: { children: ReactNode; className?: string }) {
  const client = useQueryClient();
  const close = useHostShutdown();

  function signOut() {
    close();
    client.clear();
  }

  return (
    <form action="/api/auth/logout" method="post" className={className} onSubmit={signOut}>
      {children}
    </form>
  );
}
