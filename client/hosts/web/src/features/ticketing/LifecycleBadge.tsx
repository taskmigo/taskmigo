import { Badge } from "@taskmigo/ui/Badge";

export function LifecycleBadge({ status, label }: { status: string; label: string }) {
  return <Badge variant={status === "ACTIVE" ? "success" : "secondary"}>{label}</Badge>;
}
