"use client";

import { Button } from "@taskmigo/ui";
import { Plus } from "lucide-react";
import { ticketFieldPath } from "#/routes.ts";
import { ResourceListView, type ResourceDefinition } from "#/internal/shared/resources/ResourceList.tsx";
import { useTicketFields } from "./ticket-field-queries";

const fieldDefinition = {
  title: "Ticket fields",
  description: "Shared field definitions available to templates.",
  endpoint: "ticket-fields",
  detailPath: ticketFieldPath,
  columns: [
    { key: "label", label: "Name", presentation: "link" },
    { key: "key", label: "Key" },
    { key: "dataType", label: "Data type" },
    { key: "status", label: "Status", presentation: "badge" },
  ],
} satisfies ResourceDefinition;

export function TicketFieldsList({ onCreate }: { onCreate: () => void }) {
  const query = useTicketFields();
  const result = query.isSuccess ? { value: query.data } : undefined;
  const current = query.isError ? { error: query.error.message } : result;

  return (
    <ResourceListView
      definition={fieldDefinition}
      current={current}
      retry={() => void query.refetch()}
      action={
        <Button onClick={onCreate}>
          <Plus />
          Create ticket field
        </Button>
      }
    />
  );
}
