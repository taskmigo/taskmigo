import type { ComponentProps } from "react";

import { type Button as ShadcnButton, buttonVariants as shadcnButtonVariants } from "@taskmigo/shadcn/button";
import { cn } from "cn";

const touchTarget = "pointer-coarse:min-h-11 pointer-coarse:min-w-11";

const textLayout =
  "min-w-0 max-w-full shrink [&>span:not([aria-hidden=true])]:min-w-0 [&>span:not([aria-hidden=true])]:truncate";

// A thin, fully opaque ring keeps the 3:1 contrast required for focus without the heavy default halo.
const focusIndicator =
  "focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring dark:focus-visible:ring-ring";

type UpstreamVariant = NonNullable<ComponentProps<typeof ShadcnButton>["variant"]>;

/** `destructive-outline` opens or stages a destructive step; `destructive` confirms it. */
export type ButtonVariant = UpstreamVariant | "destructive-outline";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

const textSizes = { xs: "xs", sm: "sm", md: "default", lg: "lg" } as const;
const iconSizes = { xs: "icon-xs", sm: "icon-sm", md: "icon", lg: "icon-lg" } as const;

export function resolveButtonSize(size: ButtonSize, iconOnly: boolean) {
  return {
    size: iconOnly ? iconSizes[size] : textSizes[size],
    className: cn(
      size === "md" && !iconOnly && "h-9 rounded-md px-3 text-sm gap-2",
      size === "lg" && (iconOnly ? "size-11" : "h-11"),
      !iconOnly && textLayout,
      focusIndicator,
      touchTarget,
    ),
  };
}

type ButtonStyleProperties = {
  variant?: ButtonVariant | null | undefined;
  size?: ButtonSize;
  iconOnly?: boolean;
  className?: string | undefined;
};

/** The upstream variant that a public variant is built on. */
export function upstreamButtonVariant(variant: ButtonVariant | null | undefined) {
  return variant === "destructive-outline" ? "outline" : variant;
}

export function resolveButtonVariant(variant: ButtonVariant | null | undefined) {
  if (variant === "destructive-outline") {
    return "border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive dark:border-destructive dark:hover:bg-destructive/10";
  }

  if (variant === "destructive") {
    return "bg-destructive text-destructive-foreground hover:bg-destructive/90 dark:bg-destructive dark:hover:bg-destructive/90";
  }

  if (variant === undefined || variant === "default") {
    return "hover:bg-x-primary-hover";
  }

  // Quiet actions must stay visible on the tinted canvas, where the muted surface matches the background.
  if (variant === "ghost") {
    return "hover:bg-foreground/10 aria-expanded:bg-foreground/10 dark:hover:bg-foreground/10 dark:aria-expanded:bg-foreground/10";
  }

  return "";
}

/** Public button styling shares the same sizing contract as Button. */
export function buttonVariants({
  variant = "default",
  size = "md",
  iconOnly = false,
  className,
}: ButtonStyleProperties = {}) {
  const resolved = resolveButtonSize(size, iconOnly);

  return cn(
    shadcnButtonVariants({ variant: upstreamButtonVariant(variant), size: resolved.size }),
    resolved.className,
    resolveButtonVariant(variant),
    className,
  );
}

/** Style semantic links without rendering a button role on an anchor. */
export function linkButtonVariants(
  variant: ButtonVariant = "default",
  className?: string,
  size: ButtonSize = "md",
  iconOnly = false,
) {
  return buttonVariants({ variant, className, size, iconOnly });
}
