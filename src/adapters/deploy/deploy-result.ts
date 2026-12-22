// The result of one deploy, shared by the deploy state and the release freshness.
import { z } from "zod";

export const deployResultSchema = z.enum(["passed", "failed", "cancelled", "running"]);
export type DeployResult = z.infer<typeof deployResultSchema>;
