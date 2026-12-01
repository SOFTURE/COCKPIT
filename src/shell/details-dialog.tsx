"use client";

// The app's details dialog: a header that stays at the top while the body scrolls (a line of facts, the title, one line
// of description, the close button), the body, and a footer that stays at the bottom (the actions). Any record that
// opens its whole content and its decision in a popup uses it, so every such popup reads the same way.
// The theme has `DialogFooter sticky` but no sticky header yet (SOFTURE/AI#1576): the header mirrors the footer's
// classes here, in one place, until `DialogHeader sticky` ships. The theme's close button is absolutely placed in the
// scrolling content and would scroll away, so the header carries its own.
import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@softure-ai/theme-notion";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";

// The mirror of the theme's `DialogFooter sticky`, over the content's `p-6`; the right padding keeps the title clear
// of the 44 px close button in the header's corner.
const STICKY_HEADER = "sticky -top-6 z-10 -mx-6 -mt-6 gap-1.5 border-b border-border bg-popover px-6 pt-5 pb-4 pr-14 text-left";

export interface DetailsDialogProps {
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** Names the dialog for tests and styles (`data-details-dialog`). */
  readonly dialogKey: string;
  /** The close button's accessible name, from the message layer. */
  readonly closeLabel: string;
  /** A line of facts above the title: an ID, a tag, the owning record. */
  readonly facts?: ReactNode;
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly children: ReactNode;
  /** The actions; left out, the dialog has no footer. */
  readonly footer?: ReactNode;
}

export function DetailsDialog({ isOpen, onOpenChange, dialogKey, closeLabel, facts, title, description, children, footer }: DetailsDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="form" showCloseButton={false} data-details-dialog={dialogKey} className="gap-5">
        <DialogHeader className={STICKY_HEADER} data-details-header="">
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon-touch" className="absolute top-1 right-1 text-muted-foreground" aria-label={closeLabel}>
              <XIcon aria-hidden="true" />
            </Button>
          </DialogClose>
          {facts === undefined ? null : <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-small text-muted-foreground">{facts}</div>}
          <DialogTitle className="line-clamp-2 break-words text-heading-3">{title}</DialogTitle>
          {description === undefined ? null : <DialogDescription className="text-small">{description}</DialogDescription>}
        </DialogHeader>
        <div className="grid min-w-0 gap-5" data-details-body="">
          {children}
        </div>
        {footer === undefined ? null : (
          <DialogFooter sticky className="block" data-details-footer="">
            {footer}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
