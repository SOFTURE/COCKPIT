// A workflow run that deploys the project, as the forge lists the runs of `deploy.yml`. A deployment another workflow
// wrote takes the same shape (`read-platform-deploys.ts`), so both are read alike.
import { z } from "zod";

export const deployRunSchema = z.object({
  id: z.number().int(),
  head_branch: z.string().nullable().optional(),
  event: z.string().nullable().optional(),
  head_repository: z.object({ full_name: z.string() }).nullable().optional(),
  status: z.string().nullable(),
  conclusion: z.string().nullable(),
  // Rendered as a link on the project page: only a web address, never another scheme.
  html_url: z.url({ protocol: /^https?$/ }),
  created_at: z.string(),
  updated_at: z.string().nullable().optional(),
});
export type DeployRun = z.infer<typeof deployRunSchema>;
