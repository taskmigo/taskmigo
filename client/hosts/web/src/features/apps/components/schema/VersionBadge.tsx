"use client";

import { useTranslations } from "next-intl";
import { StatusBadge } from "../StatusBadge.tsx";

/** Whether a version is the one in use. */
export function VersionBadge({ status }: { status: string }) {
  const t = useTranslations("components.schema.history");

  return (
    <StatusBadge
      value={status}
      values={{ ACTIVE: t("active"), SUPERSEDED: t("superseded") }}
      tones={{ ACTIVE: "success" }}
    />
  );
}
