"use client";

import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@taskmigo/ui/AlertDialog";
import { Button } from "@taskmigo/ui/Button";
import { useDeletePeople } from "./people-queries.ts";

type Person = { id?: string | null | undefined; displayName?: string | null | undefined };

function failureReason(status: number | undefined) {
  if (status === 403 || status === 404) {
    return "not allowed or no longer available";
  }

  return status === undefined ? "request did not complete" : "request failed";
}

export function DeletePeopleDialog({
  open,
  people,
  onOpenChange,
  onSettled,
}: {
  open: boolean;
  people: readonly Person[];
  onOpenChange: (open: boolean) => void;
  /** Called after every attempt with the ids that could not be deleted. */
  onSettled: (failedIds: string[]) => void;
}) {
  const mutation = useDeletePeople();
  const running = mutation.isPending;
  const report = mutation.data;
  // Keep the names visible after a refetch removed deleted rows from `people`.
  const [snapshot, setSnapshot] = useState<readonly Person[]>([]);

  const listed = report ? snapshot : people;
  const nameOf = (id: string) => listed.find((person) => person.id === id)?.displayName ?? "Unknown person";

  function close(next: boolean) {
    if (running) {
      return;
    }
    if (!next) {
      mutation.reset();
    }
    onOpenChange(next);
  }

  async function confirm() {
    setSnapshot(people);
    const ids = people.flatMap((person) => (person.id ? [person.id] : []));
    try {
      const result = await mutation.mutateAsync(ids);
      onSettled(result.failed.map((failure) => failure.id));
    } catch {
      // Unexpected failures leave the selection and the confirmation untouched.
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={close}>
      <AlertDialogContent>
        {report ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {report.failed.length === 0 ? "People deleted" : "Some people were not deleted"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {report.deleted.length} deleted, {report.failed.length} failed.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {report.failed.length > 0 && (
              <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm" aria-label="Failed deletions">
                {report.failed.map((failure) => (
                  <li key={failure.id}>
                    {nameOf(failure.id)}: {failureReason(failure.status)}
                  </li>
                ))}
              </ul>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>Close</AlertDialogCancel>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Delete {people.length} {people.length === 1 ? "person" : "people"}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                They lose access immediately and cannot be restored. Identifying data is erased after the configured
                retention period, or immediately when none is configured. Deleting is not atomic: if a deletion fails,
                the others still continue.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm" aria-label="People to delete">
              {people.map((person) => (
                <li key={person.id}>{person.displayName ?? "Unknown person"}</li>
              ))}
            </ul>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={running}>Cancel</AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={running || people.length === 0}
                onClick={() => void confirm()}
              >
                {running ? "Deleting…" : "Delete"}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
