// A broadcast's kind (WD-1), as one quiet badge beside the origin badge, the same on the broadcast list and on the
// broadcast page: a workflow broadcast shows "Run workflow · <file>"; an issue broadcast (most) shows none.
import { Badge } from "@softure-ai/theme-notion";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { BroadcastWorkflow } from "../../modules/projects/broadcasts.ts";
import { getWorkflowFile } from "../forge/workflows.ts";

export type KindCopy = AppMessages["broadcast"]["kind"];

/** The badge's text, or null for an issue broadcast. */
export function getKindLabel(copy: KindCopy, workflow: BroadcastWorkflow | null): string | null {
  return workflow === null ? null : fillMessage(copy.badge, { file: getWorkflowFile(workflow.path) });
}

export function BroadcastKindBadge({ copy, workflow }: { readonly copy: KindCopy; readonly workflow: BroadcastWorkflow | null }) {
  const label = getKindLabel(copy, workflow);
  if (label === null) {
    return null;
  }
  return (
    <Badge variant="tag" color="gray" title={copy.hint} data-broadcast-kind="workflow" className="max-w-full truncate align-middle">
      {label}
    </Badge>
  );
}
