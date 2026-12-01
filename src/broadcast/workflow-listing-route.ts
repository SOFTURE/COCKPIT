// The watched projects' workflows as the Actions page's Run form reads them from its route (`/api/workflows`): the
// answer's shape and the schema that narrows it in the browser. `projects` is null when COCKPIT has no forge access.
import { z } from "zod";
import { WORKFLOW_INPUT_TYPES } from "../forge/workflow-definition.ts";
import type { ProjectWorkflows } from "./workflow-choices.ts";

export const WORKFLOW_LISTING_URL = "/api/workflows";

export interface WorkflowListingAnswer {
  readonly projects: ProjectWorkflows[] | null;
}

const inputSchema = z.object({
  key: z.string(),
  type: z.enum(WORKFLOW_INPUT_TYPES),
  required: z.boolean(),
  default: z.string().nullable(),
  description: z.string().nullable(),
  options: z.array(z.string()),
});

const definitionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("dispatchable"), inputs: z.array(inputSchema) }),
  z.object({ kind: z.literal("not_dispatchable") }),
  z.object({ kind: z.literal("invalid") }),
]);

export const workflowListingAnswerSchema: z.ZodType<WorkflowListingAnswer> = z.object({
  projects: z
    .array(
      z.object({
        key: z.string(),
        fullName: z.string(),
        workflows: z.array(z.object({ path: z.string(), name: z.string(), definition: definitionSchema.nullable() })).nullable(),
      }),
    )
    .nullable(),
});
