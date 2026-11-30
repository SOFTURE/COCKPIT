"use client";

// Promoting a queued roadmap, or one of its items, to work: the shared confirm-and-send issue control
// (`ConfirmIssueForm`) with the roadmap's words. Once sent (now or earlier) the control is the link to the issue.
import { Rocket } from "lucide-react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { ConfirmIssueForm } from "../shell/confirm-issue-form.tsx";
import type { PromoteFormState } from "./promote-form-state.ts";

export interface PromoteFormProps {
  readonly copy: AppMessages["roadmapView"]["promote"];
  readonly repositoryKey: string;
  readonly projectName: string;
  readonly slug: string;
  readonly roadmapName: string;
  /** The item to promote; null promotes the whole roadmap. */
  readonly itemId: string | null;
  /** The open issue that already promotes it, with the text that names it. */
  readonly sent: { readonly text: string; readonly url: string; readonly number: number } | null;
  readonly action: (previous: PromoteFormState, formData: FormData) => Promise<PromoteFormState>;
}

export function PromoteForm({ copy, repositoryKey, projectName, slug, roadmapName, itemId, sent, action }: PromoteFormProps) {
  const isWhole = itemId === null;
  const itemName = isWhole ? undefined : fillMessage(copy.itemButtonLabel, { id: itemId });
  return (
    <ConfirmIssueForm
      trigger={{
        label: isWhole ? copy.wholeButton : copy.itemButton,
        accessibleName: itemName,
        icon: Rocket,
        variant: "outline",
        isLabelHiddenOnPhone: !isWhole,
        attributes: { "data-promote": itemId ?? "roadmap" },
      }}
      dialog={{
        title: isWhole ? fillMessage(copy.wholeQuestion, { roadmap: roadmapName }) : fillMessage(copy.itemQuestion, { id: itemId }),
        description: fillMessage(isWhole ? copy.wholeHint : copy.itemHint, { project: projectName }),
      }}
      copy={copy}
      fields={isWhole ? { repositoryKey, slug } : { repositoryKey, slug, itemId }}
      sent={sent}
      isLinkCompact={!isWhole}
      linkAttributes={{ "data-promoted": "" }}
      action={action}
    />
  );
}
