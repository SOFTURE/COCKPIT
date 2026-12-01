"use client";

// One owner entry as a compact list row that opens its details in a dialog (the inbox and the project page). The row
// shows the item and a short title with one line of facts; the title and the row's "Details and answer" button open
// the same dialog (the app's `DetailsDialog`): a fixed header with the entry's facts and title, the body with what to do,
// where it comes from and what each answer does, and a fixed footer with the answer form.
import { Button, ListEntry, ListItem } from "@softure-ai/theme-notion";
import { useEffect, useState, type ReactNode } from "react";
import { DetailsDialog } from "../shell/details-dialog.tsx";

// 44 px on a phone, the theme's 28 px control from md up (as the answer buttons).
const CONTROL_SIZE = "md:h-7 md:px-2.5";

export interface InboxEntryDialogProps {
  /** `<project>:<entry id>`: entry ids repeat across projects. */
  readonly entryKey: string;
  /** The row's title: the item and the short title. */
  readonly title: ReactNode;
  /** The title button's accessible name. */
  readonly openLabel: string;
  readonly details: ReactNode;
  readonly status?: ReactNode;
  /** The row's button that opens the dialog; null leaves only the title as the opener. */
  readonly detailsLabel: string | null;
  /** Other controls on the row (Retry of an answered entry). */
  readonly actions?: ReactNode;
  /** The header's facts line: the item, the kind, the project. */
  readonly dialogFacts: ReactNode;
  readonly dialogTitle: ReactNode;
  readonly dialogDescription: ReactNode;
  readonly dialogBody: ReactNode;
  /** The fixed footer: the answer form, or the answer's state once answered. */
  readonly dialogFooter: ReactNode;
  readonly closeLabel: string;
}

/**
 * The entries whose dialog is open. Answering moves a row from "Waiting for you" to the answered list, which mounts it
 * anew; the new row opens its dialog again from here, so the owner sees the answer's issue where they sent it.
 */
const openEntryKeys = new Set<string>();

export function InboxEntryDialog(props: InboxEntryDialogProps) {
  const { entryKey, title, openLabel, details, status, detailsLabel, actions, dialogFacts, dialogTitle, dialogDescription, dialogBody, dialogFooter, closeLabel } = props;
  const [isOpen, setIsOpen] = useState(() => openEntryKeys.has(entryKey));
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    openEntryKeys.add(entryKey);
    return () => {
      openEntryKeys.delete(entryKey);
    };
  }, [isOpen, entryKey]);
  const opener =
    detailsLabel === null ? null : (
      <Button type="button" variant="outline" size="touch" className={CONTROL_SIZE} onClick={() => setIsOpen(true)} data-entry-details="">
        {detailsLabel}
      </Button>
    );
  return (
    <ListItem>
      <ListEntry
        title={
          <button
            type="button"
            aria-label={openLabel}
            aria-haspopup="dialog"
            onClick={() => setIsOpen(true)}
            className="min-w-0 rounded-sm text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            data-entry-title=""
          >
            {title}
          </button>
        }
        data-entry={entryKey}
        status={status}
        actions={
          opener === null && actions === undefined ? undefined : (
            <>
              {opener}
              {actions}
            </>
          )
        }
        details={details}
      />
      <DetailsDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        dialogKey={entryKey}
        closeLabel={closeLabel}
        facts={dialogFacts}
        title={dialogTitle}
        description={dialogDescription}
        footer={dialogFooter}
      >
        {dialogBody}
      </DetailsDialog>
    </ListItem>
  );
}
