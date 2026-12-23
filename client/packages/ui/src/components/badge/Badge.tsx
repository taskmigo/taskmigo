import { Badge as UpstreamBadge } from "@taskmigo/shadcn/badge";
import { cn } from "cn";
import type { ComponentProps } from "react";

type UpstreamProperties = ComponentProps<typeof UpstreamBadge>;

const semanticVariants = {
  success: "bg-x-success-surface text-x-success",
  warning: "bg-x-warning-surface text-x-warning",
  accent: "bg-accent text-accent-foreground",
};

export type BadgeVariant = NonNullable<UpstreamProperties["variant"]> | keyof typeof semanticVariants;

/** The upstream badge with the semantic outcomes of the shared theme. */
export function Badge({
  variant,
  className,
  ...properties
}: Omit<UpstreamProperties, "variant"> & { variant?: BadgeVariant | undefined }) {
  if (variant === "success" || variant === "warning" || variant === "accent") {
    return <UpstreamBadge variant="secondary" className={cn(semanticVariants[variant], className)} {...properties} />;
  }

  return <UpstreamBadge {...(variant && { variant })} className={className} {...properties} />;
}
