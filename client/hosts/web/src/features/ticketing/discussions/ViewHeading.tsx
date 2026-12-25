"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Heading of a view that replaced another one; it takes focus, so that keyboard and screen reader users follow. */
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
    if (focus) {
      heading.current?.focus();
    }
  }, [focus]);

  return (
    <h2 ref={heading} tabIndex={-1} className={className + " outline-none"}>
      {children}
    </h2>
  );
}
