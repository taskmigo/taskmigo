"use client";

import { useState } from "react";
import { TicketFieldCreateForm } from "./TicketFieldCreateForm";
import { TicketFieldsList } from "./TicketFieldsList";

export function TicketFieldsManagement() {
  const [creating, setCreating] = useState(false);
  if (creating) {
    return <TicketFieldCreateForm onCancel={() => setCreating(false)} />;
  }

  return <TicketFieldsList onCreate={() => setCreating(true)} />;
}
