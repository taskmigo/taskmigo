import type { TemplateVersion } from "@taskmigo/protocol";
import { Badge } from "@taskmigo/ui/Badge";
import { useTranslations } from "next-intl";
import { useInstantText } from "#/features/account/time-zone/use-time-zone.ts";
import { useLabel } from "../labels/use-label";
import { LifecycleBadge } from "../LifecycleBadge";

type SnapshotField = TemplateVersion["fields"][number];

/** Read a resolved snapshot without relying on the current Field registry. */
export function TicketTemplateSnapshot({ template }: { template: TemplateVersion }) {
  const t = useTranslations("ticketTypes.snapshot");
  const statuses = useTranslations("ticketTypes.history");
  const instant = useInstantText();

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-semibold">{t("version", { version: template.version })}</h4>
          <LifecycleBadge
            status={template.status}
            label={statuses(template.status === "ACTIVE" ? "active" : "superseded")}
          />
        </div>
        <p className="text-sm break-words text-muted-foreground">
          {t("activated", { at: instant(template.activatedAt) })}
        </p>
        {template.supersededAt && (
          <p className="text-sm break-words text-muted-foreground">
            {t("superseded", { at: instant(template.supersededAt) })}
          </p>
        )}
      </div>
      {template.fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noFields")}</p>
      ) : (
        <ul className="divide-y border-t">
          {template.fields.map((field) => (
            <SnapshotEntry key={field.fieldId} field={field} />
          ))}
        </ul>
      )}
    </div>
  );
}

function SnapshotEntry({ field }: { field: SnapshotField }) {
  const t = useTranslations("ticketTypes.snapshot");
  const types = useTranslations("ticketFields.dataTypes");
  const label = useLabel();
  const instant = useInstantText("auto");
  const { options, multiple, ...bounds } = field.constraints ?? {};

  const boundText = (value: unknown) => {
    const text = String(value);

    return field.dataType === "DATETIME" ? instant(text) : text;
  };

  const details = [
    field.key,
    types(field.dataType),
    ...(["minLength", "maxLength", "minimum", "maximum"] as const).flatMap((bound) =>
      bounds[bound] === undefined ? [] : [t(bound, { value: boundText(bounds[bound]) })],
    ),
    ...(field.dataType === "ENUM" ? [t(multiple ? "multiple" : "single")] : []),
  ];

  return (
    <li className="flex min-w-0 items-start justify-between gap-3 py-3">
      <div className="min-w-0 space-y-1">
        <h5 className="text-sm font-medium break-words">{label(field.labels)}</h5>
        <p className="text-xs break-words text-muted-foreground">{details.join(" · ")}</p>
        {options && options.length > 0 && (
          <ul aria-label={t("allowedOptions")} className="flex flex-wrap gap-1.5 pt-1">
            {options.map((option) => (
              <li key={option.key} className="max-w-full">
                <Badge variant="outline" className="h-auto min-h-5 max-w-full whitespace-normal">
                  <span className="min-w-0 break-words">{label(option.labels)}</span>
                  <span className="min-w-0 font-mono break-all text-muted-foreground">{option.key}</span>
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Badge variant="secondary">{field.required ? t("required") : t("optional")}</Badge>
    </li>
  );
}
