"use client";

import type { ComponentProps } from "react";

/**
 * The `<form>` of a TanStack form. The library accepts another submission while one is still running, so this ignores
 * it until `onSubmit` has settled.
 */
export function Form({
  form,
  ...attributes
}: Omit<ComponentProps<"form">, "action" | "method" | "onSubmit"> & {
  form: { readonly state: { readonly isSubmitting: boolean }; handleSubmit: () => Promise<void> };
}) {
  return (
    // react-doctor-disable-next-line react-doctor/no-prevent-default
    <form
      {...attributes}
      onSubmit={(event) => {
        // TanStack Form owns submission; the browser must not also submit the form.
        event.preventDefault();

        if (!form.state.isSubmitting) {
          void form.handleSubmit();
        }
      }}
    />
  );
}
