"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Heading of a view that replaced another one; it takes focus, so that keyboard and screen reader users follow. An open
 * question keeps the focus, because the view can change behind it when an answer from the server arrives.
 */
export function ViewHeading({
  children,
  focus,
  className,
}: {
  children: ReactNode;
  focus: boolean;
  className: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focus && !document.activeElement?.closest("[role=alertdialog][data-open]")) {
      heading.current?.focus();
    }
  }, [focus]);

  return (
    <h2 ref={heading} tabIndex={-1} className={className + " outline-none"}>
      {children}
    </h2>
  );
}
