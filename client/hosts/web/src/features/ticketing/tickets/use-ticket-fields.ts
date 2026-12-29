import { useUIFamilyAccess } from "#/internal/shared/ui-access/ui-access-context.ts";
import type { UIResourceFamilyId } from "#/internal/shared/ui-access/ui-resources.generated.ts";
import type { TemplateField } from "./ticket-form-values";

/** Which custom Fields of a Template one screen shows. */
export function useTicketFields(family: { id: UIResourceFamilyId }) {
  const decide = useUIFamilyAccess(family.id);

  return {
    shown: (fields: readonly TemplateField[]) => fields.filter((field) => decide(field.key) === "allowed"),
    loading: (fields: readonly TemplateField[]) => fields.some((field) => decide(field.key) === "loading"),
    /** Whether a form cannot be submitted: a required Field that it does not show has no value to keep. */
    blocked: (fields: readonly TemplateField[], stored?: Readonly<Record<string, unknown>>) =>
      fields.some((field) => {
        const decision = decide(field.key);
        const missing = stored?.[field.key] === undefined || stored[field.key] === null;

        return field.required && missing && decision !== "allowed" && decision !== "loading";
      }),
  };
}
