"use client";

// The one confirm-and-send control of a cockpit issue (Promote on the roadmap page, Ask to repair on the Error tab): a
// button opens a confirmation that names the project and what happens; only the confirmation sends. Once sent (now or
// earlier) the control is the link to the issue.
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  FieldError,
} from "@softure-ai/theme-notion";
import type { LucideIcon } from "lucide-react";
import { useActionState, useState } from "react";
import { INITIAL_ISSUE_FORM_STATE, type IssueFormState } from "./issue-form-state.ts";

type DataAttributes = Readonly<Record<`data-${string}`, string>>;

export interface ConfirmIssueFormProps {
  readonly trigger: {
    readonly label: string;
    /** The button's accessible name when it differs from its label (a row's button names its item). */
    readonly accessibleName?: string;
    readonly icon: LucideIcon;
    /** `default` for a card's one primary action, `outline` beside other controls. */
    readonly variant: "default" | "outline";
    /** On a phone the button shows only its icon (a row's button); its name stays. */
    readonly isLabelHiddenOnPhone?: boolean;
    readonly attributes: DataAttributes;
  };
  readonly dialog: { readonly title: string; readonly description: string };
  readonly copy: { readonly send: string; readonly sending: string; readonly cancel: string };
  /** The hidden fields the action reads. */
  readonly fields: Readonly<Record<string, string>>;
  /** The open issue it already became, with the text that names it. */
  readonly sent: { readonly text: string; readonly url: string; readonly number: number } | null;
  /** On a phone the link shows only the issue number, with the full text as its name (a row's link). */
  readonly isLinkCompact?: boolean;
  /** The button and the link fill the width on a phone (a card's action under its title). */
  readonly isFullWidthOnPhone?: boolean;
  readonly linkAttributes: DataAttributes;
  readonly action: (previous: IssueFormState, formData: FormData) => Promise<IssueFormState>;
}

// 44 px on a phone, the theme's 28 px control from md up (as the page's other actions).
const CONTROL_SIZE = "md:h-7 md:px-2.5";
const FULL_WIDTH_ON_PHONE = "max-sm:w-full";

interface SentLinkProps {
  readonly text: string;
  readonly url: string;
  readonly number: number;
  readonly isCompact: boolean;
  readonly isFullWidthOnPhone: boolean;
  readonly attributes: DataAttributes;
}

function SentLink({ text, url, number, isCompact, isFullWidthOnPhone, attributes }: SentLinkProps) {
  return (
    <a
      href={url}
      rel="noreferrer"
      target="_blank"
      aria-label={isCompact ? text : undefined}
      className={`inline-flex min-h-touch-target items-center px-1 text-small whitespace-nowrap underline underline-offset-2 md:min-h-7${isFullWidthOnPhone ? ` ${FULL_WIDTH_ON_PHONE}` : ""}`}
      {...attributes}
    >
      {isCompact ? (
        <>
          <span className="hidden sm:inline">{text}</span>
          <span className="sm:hidden">{`#${String(number)}`}</span>
        </>
      ) : (
        text
      )}
    </a>
  );
}

export function ConfirmIssueForm({ trigger, dialog, copy, fields, sent, isLinkCompact = false, isFullWidthOnPhone = false, linkAttributes, action }: ConfirmIssueFormProps) {
  const [state, formAction, isPending] = useActionState(action, INITIAL_ISSUE_FORM_STATE);
  const [isOpen, setIsOpen] = useState(false);
  const linkProps = { isCompact: isLinkCompact, isFullWidthOnPhone, attributes: linkAttributes };

  if (state.status === "sent") {
    return (
      <span role="status" className={isFullWidthOnPhone ? FULL_WIDTH_ON_PHONE : undefined}>
        <SentLink text={state.message} url={state.issueUrl} number={state.issueNumber} {...linkProps} />
      </span>
    );
  }
  if (sent !== null) {
    return <SentLink text={sent.text} url={sent.url} number={sent.number} {...linkProps} />;
  }

  const Icon = trigger.icon;
  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !isPending && setIsOpen(open)}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant={trigger.variant}
          size="touch"
          className={isFullWidthOnPhone ? `${CONTROL_SIZE} ${FULL_WIDTH_ON_PHONE}` : CONTROL_SIZE}
          aria-label={trigger.accessibleName}
          title={trigger.accessibleName}
          {...trigger.attributes}
        >
          <Icon aria-hidden="true" />
          {trigger.isLabelHiddenOnPhone === true ? <span className="hidden sm:inline">{trigger.label}</span> : trigger.label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={formAction} className="grid gap-4">
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <AlertDialogHeader>
            <AlertDialogTitle>{dialog.title}</AlertDialogTitle>
            <AlertDialogDescription>{dialog.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <div role="status" aria-live="polite">
            {state.status === "failed" ? <FieldError>{state.message}</FieldError> : null}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel size="touch" className={CONTROL_SIZE} disabled={isPending}>
              {copy.cancel}
            </AlertDialogCancel>
            <Button type="submit" size="touch" className={CONTROL_SIZE} disabled={isPending}>
              {isPending ? copy.sending : copy.send}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
