"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useWorkPath } from "./work-organization.ts";

/** A link that stays in the selected Organization when it leads to a work page. */
export function WorkLink({ href, ...properties }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  return <Link href={useWorkPath()(href)} {...properties} />;
}
