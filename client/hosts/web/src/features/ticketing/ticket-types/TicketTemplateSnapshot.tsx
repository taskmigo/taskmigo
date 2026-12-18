import type { TemplateVersion } from "@taskmigo/protocol";
import { Badge } from "@taskmigo/ui/Badge";

/** Read a resolved snapshot without relying on the current Field registry. */
export function TicketTemplateSnapshot({ template }: { template: TemplateVersion }) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-medium">Version {template.version}</h4>
          <Badge variant="secondary">{template.status}</Badge>
        </div>
        <p className="break-words text-sm text-muted-foreground">Activated: {template.activatedAt}</p>
        {template.supersededAt && (
          <p className="break-words text-sm text-muted-foreground">Superseded: {template.supersededAt}</p>
        )}
      </div>
      {template.fields.length === 0 && <p className="text-sm text-muted-foreground">No fields in this version.</p>}
      <div className="divide-y rounded-lg border">
        {template.fields.map((field) => (
          <section key={field.fieldId} className="min-w-0 space-y-2 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <h5 className="min-w-0 break-words font-medium">{field.label}</h5>
              <Badge variant="secondary">{field.required ? "Required" : "Optional"}</Badge>
            </div>
            <p className="break-words text-sm text-muted-foreground">
              {field.key} · {field.dataType}
            </p>
            <dl className="space-y-1 text-sm">
              {Object.entries(field.constraints ?? {}).map(([key, value]) => (
                <div key={key} className="flex flex-wrap gap-x-2">
                  <dt className="text-muted-foreground">{key}</dt>
                  <dd className="min-w-0 break-all">{Array.isArray(value) ? value.join(", ") : String(value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
