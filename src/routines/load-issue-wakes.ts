// The routine fires of some issues of one project, for a screen that names those issues (the roadmap page's
// promotions). A storage failure shows no fires instead of failing the page: the issues themselves still show.
import "server-only";
import { createLogger } from "@softure-ai/observability";
import { findFires } from "../../modules/projects/routines.ts";
import { getDatabase } from "../database.ts";
import { getIssueWake, type IssueWake } from "./wake-view.ts";

const logger = createLogger("routines");

/** The fires of each given issue by its number; an issue without recorded fires is left out. */
export async function loadIssueWakes(repositoryKey: string, issueNumbers: readonly number[]): Promise<ReadonlyMap<number, IssueWake>> {
  const numbers = [...new Set(issueNumbers)];
  if (numbers.length === 0) {
    return new Map();
  }
  const { db } = await getDatabase();
  const fires = await findFires(
    db,
    numbers.map((issueNumber) => ({ repositoryKey, issueNumber })),
  );
  if (!fires.ok) {
    logger.error("reading the fires of issues failed", { repository: repositoryKey, issues: numbers.join(",") });
    return new Map();
  }
  return new Map(numbers.flatMap((issueNumber) => {
    const wake = getIssueWake(fires.value, repositoryKey, issueNumber);
    return wake === null ? [] : [[issueNumber, wake] as const];
  }));
}
