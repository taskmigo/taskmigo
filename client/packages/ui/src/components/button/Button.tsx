import { Children, type ComponentProps, type ReactNode } from "react";

import { Button as ShadcnButton } from "@taskmigo/shadcn/button";
import { cn } from "cn";

import {
  type ButtonSize,
  type ButtonVariant,
  resolveButtonSize,
  resolveButtonVariant,
  upstreamButtonVariant,
} from "./button-variants";

type ButtonProperties = Omit<ComponentProps<typeof ShadcnButton>, "size" | "variant"> & {
  variant?: ButtonVariant | null | undefined;
  size?: ButtonSize;
  iconOnly?: boolean;
};

function renderLabels(children: ReactNode) {
  return Children.map(children, (child) => {
    if (typeof child === "string" || typeof child === "number") {
      return (
        <span className="min-w-0 truncate" title={String(child)}>
          {child}
        </span>
      );
    }

    return child;
  });
}

/** Four sizes; the icon-only layout uses the same scale. */
export function Button({
  className,
  children,
  variant = "default",
  size = "md",
  iconOnly = false,
  ...properties
}: ButtonProperties) {
  const resolved = resolveButtonSize(size, iconOnly);

  return (
    <ShadcnButton
      variant={upstreamButtonVariant(variant)}
      size={resolved.size}
      className={cn(resolved.className, resolveButtonVariant(variant), className)}
      {...properties}
    >
      {iconOnly ? children : renderLabels(children)}
    </ShadcnButton>
  );
}
