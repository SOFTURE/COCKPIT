"use client";

// Asking a broken project to fix itself (RP-2): the shared confirm-and-send issue control (`ConfirmIssueForm`, as the
// roadmap page's Promote) with the Error tab's words, as the Error card's one primary action. While a repair issue is
// open the control is the link to it.
import { Wrench } from "lucide-react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { ConfirmIssueForm } from "../shell/confirm-issue-form.tsx";
import type { IssueFormState } from "../shell/issue-form-state.ts";
import type { OpenRepair } from "./repair-issue.ts";

export interface RepairFormProps {
  readonly copy: AppMessages["projectPage"]["errorTab"]["repair"];
  readonly repositoryKey: string;
  readonly projectName: string;
  /** The project's open repair issue; null shows the button. */
  readonly open: OpenRepair | null;
  readonly action: (previous: IssueFormState, formData: FormData) => Promise<IssueFormState>;
}

export function RepairForm({ copy, repositoryKey, projectName, open, action }: RepairFormProps) {
  return (
    <ConfirmIssueForm
      trigger={{ label: copy.button, icon: Wrench, variant: "default", attributes: { "data-repair": "" } }}
      dialog={{ title: fillMessage(copy.question, { project: projectName }), description: fillMessage(copy.hint, { project: projectName }) }}
      copy={copy}
      fields={{ repositoryKey }}
      sent={open === null ? null : { text: fillMessage(copy.alreadySent, { number: open.number }), url: open.url, number: open.number }}
      isFullWidthOnPhone
      linkAttributes={{ "data-repair-issue": "" }}
      action={action}
    />
  );
}
