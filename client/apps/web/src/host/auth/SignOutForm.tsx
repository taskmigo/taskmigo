"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";

export function SignOutForm({ children, className }: { children: ReactNode; className?: string }) {
  const client = useQueryClient();

  return (
    <form action="/api/auth/logout" method="post" className={className} onSubmit={() => client.clear()}>
      {children}
    </form>
  );
}
