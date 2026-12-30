"use client";

import type { AffiliationRecord } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useAccessPlace } from "../access-resource/access-place.ts";
import { AffiliationCard } from "./AffiliationCard.tsx";
import type { AffiliationKind } from "./AffiliationDialog.tsx";
import { organizationAffiliations } from "./affiliation-store.ts";

/** The memberships or the engagements of one person in the selected Organization. */
export function OrganizationAffiliationCard({
  kind,
  personId,
  records,
  hasAccess,
}: {
  kind: AffiliationKind;
  personId: string;
  records: readonly AffiliationRecord[];
  hasAccess: boolean | undefined;
}) {
  const sdk = useSDK();
  const { organizationId = "", readOnly } = useAccessPlace();
  const mayChange = useShown(kind === "membership" ? changeActions.changeMemberships : changeActions.changeEngagements);

  return (
    <AffiliationCard
      kind={kind}
      store={organizationAffiliations(sdk, organizationId, kind, personId)}
      editable={mayChange && !readOnly}
      records={records}
      hasAccess={hasAccess}
    />
  );
}
