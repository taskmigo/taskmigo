"use client";

import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useState } from "react";
import { TicketFieldCreateForm } from "./TicketFieldCreateForm";
import { TicketFieldsList } from "./TicketFieldsList";

export function TicketFieldsManagement() {
  const [creating, setCreating] = useState(false);
  const canCreate = useShown(changeActions.createTicketField);
  if (creating && canCreate) {
    return <TicketFieldCreateForm onCancel={() => setCreating(false)} />;
  }

  return <TicketFieldsList onCreate={() => setCreating(true)} />;
}
