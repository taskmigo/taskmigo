"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { SubmitEvent, ReactNode } from "react";
import { useHostShutdown } from "#/internal/runtime/connection/connection-context.ts";
import { useUnsavedChanges } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

export function SignOutForm({ children, className }: { children: ReactNode; className?: string }) {
  const client = useQueryClient();
  const close = useHostShutdown();

  const { confirmLeave } = useUnsavedChanges();

  function signOut(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // The menu that holds this form may close while the user decides, and a detached form cannot be submitted.
    const request = event.currentTarget.cloneNode();

    confirmLeave(() => {
      close();
      client.clear();

      if (request instanceof HTMLFormElement) {
        document.body.append(request);
        request.submit();
      }
    });
  }

  return (
    <form action="/api/auth/logout" method="post" className={className} onSubmit={signOut}>
      {children}
    </form>
  );
}
