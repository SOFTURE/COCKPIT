"use client";

// One owner entry as a compact list row that opens its details in a dialog (the inbox and the project page). The row
// shows the item and a short title with one line of facts; the title and the row's "Details and answer" button open
// the same dialog, which holds the whole entry, where it comes from, what each answer does, and the answer form.
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, ListEntry, ListItem } from "@softure-ai/theme-notion";
import { useState, type ReactNode } from "react";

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
  readonly dialogTitle: ReactNode;
  readonly dialogDescription: ReactNode;
  readonly dialogBody: ReactNode;
  readonly closeLabel: string;
}

export function InboxEntryDialog(props: InboxEntryDialogProps) {
  const { entryKey, title, openLabel, details, status, detailsLabel, actions, dialogTitle, dialogDescription, dialogBody, closeLabel } = props;
  const [isOpen, setIsOpen] = useState(false);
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
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent size="wide" closeLabel={closeLabel} closeButtonSize="touch" data-entry-dialog={entryKey}>
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>{dialogDescription}</DialogDescription>
          </DialogHeader>
          {dialogBody}
        </DialogContent>
      </Dialog>
    </ListItem>
  );
}
