"use client";

import { formLinkVariants } from "@taskmigo/ui/Form";
import { FlaskConical } from "lucide-react";
import Link from "next/link";
import { routes } from "#/routes.ts";
import { usePlaygroundOperations } from "./playground-queries.ts";

/** Leads to the Statement playground, for those who may use it. */
export function PlaygroundLink({ label }: { label: string }) {
  const operations = usePlaygroundOperations();

  return (
    operations.isSuccess && (
      <Link href={routes.statementPlayground} className={formLinkVariants("outline")}>
        <FlaskConical /> {label}
      </Link>
    )
  );
}
