// The repositories Settings offers to watch, as the Repository field reads them from their route
// (`/api/repository-suggestions`) once it is on screen: the answer's schema, which turns the read time back into a Date.
import { z } from "zod";
import type { RepositorySuggestions } from "./load-repository-suggestions.ts";

export const REPOSITORY_SUGGESTIONS_URL = "/api/repository-suggestions";

export const repositorySuggestionsSchema: z.ZodType<RepositorySuggestions, unknown> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("listed"), names: z.array(z.string()), readAt: z.iso.datetime().transform((stamp) => new Date(stamp)) }),
  z.object({ kind: z.literal("loading") }),
  z.object({ kind: z.literal("unavailable") }),
]);
