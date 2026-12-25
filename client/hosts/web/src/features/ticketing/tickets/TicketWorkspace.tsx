import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export function TicketWorkspace({
  description,
  properties,
  activity,
  editableDescription = false,
}: {
  description: ReactNode;
  properties: ReactNode;
  activity?: ReactNode;
  editableDescription?: boolean;
}) {
  const t = useTranslations("tickets.workspace");
  const panel = "min-w-0 rounded-lg border bg-card p-4 text-card-foreground sm:p-5";

  return (
    <div className={description ? "grid gap-6 xl:grid-cols-3" : "space-y-6"}>
      <section
        aria-label={t("propertiesLabel")}
        className={
          description
            ? panel +
              " xl:sticky xl:top-20 xl:col-start-3 xl:row-start-1 xl:max-h-[calc(100dvh-6.5rem)] xl:self-start xl:overflow-y-auto"
            : panel
        }
      >
        <h2 className="mb-4 font-semibold">{t("properties")}</h2>
        {properties}
      </section>
      {description && (
        <section
          aria-label={t("descriptionLabel")}
          className={(editableDescription ? "min-w-0" : panel) + " xl:col-span-2 xl:col-start-1 xl:row-start-1"}
        >
          {description}
        </section>
      )}
      {activity && (
        <section
          aria-label={t("activityLabel")}
          className={panel + " xl:col-span-2 xl:col-start-1" + (description ? " xl:row-start-2" : "")}
        >
          {activity}
        </section>
      )}
    </div>
  );
}

export function propertyGrid(hasDescription: boolean) {
  return hasDescription ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-1" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";
}
