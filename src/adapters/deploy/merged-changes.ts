// The pull requests merged into the main branch since a release, from the commits the compare API lists. A merge
// commit names its pull request on the first line ("Merge pull request #N from <owner>/<branch>", the title in the
// body, or "Merge pull request #N: <title>") and so does a squash commit ("<title> (#N)"). A commit that names none (a
// direct push, a merge of the main branch into a branch) is not counted, and neither is a commit a merged branch
// brought along: its subject may end in an issue's number. Automation is left out (`docs(roadmap)`, whether a pull
// request or a push of the roadmap sync), and the package-update routine's pull requests are told apart.
import { UPDATE_BRANCH_PREFIX, UPDATE_TITLE_PATTERN } from "../packages/packages-state.ts";

const MERGE_COMMIT = /^Merge pull request #(\d+)\b(?:: *(.*)| from [^/\s]+\/(\S+))?/;
const SQUASH_COMMIT = /^(.*)\(#(\d+)\)\s*$/;
const AUTOMATION_TITLE = /^docs\(roadmap\)/i;
const SECURITY_TITLE = /\bsecurity\b/i;

export interface ComparedCommit {
  readonly sha: string;
  readonly message: string;
  /** The parents' shas; the first one is the branch the commit was made on. */
  readonly parents: readonly string[];
}

interface MergedPullRequest {
  readonly number: string;
  /** Empty when the commit does not carry it. */
  readonly title: string;
  /** The merged branch; null when the commit does not name it. */
  readonly branch: string | null;
}

export interface MergedChanges {
  /** Distinct pull requests, without automation and package updates. */
  readonly pullRequests: number;
  /** Distinct pull requests of the package-update routine. */
  readonly packageUpdates: number;
  /** Whether a counted pull request's title names a security fix. */
  readonly hasSecurityFix: boolean;
}

function getMergedPullRequest(message: string): MergedPullRequest | null {
  const [firstLine = "", ...body] = message.split("\n");
  const merge = MERGE_COMMIT.exec(firstLine);
  if (merge?.[1] !== undefined) {
    const title = merge[2] ?? body.find((line) => line.trim() !== "") ?? "";
    return { number: merge[1], title: title.trim(), branch: merge[3] ?? null };
  }
  const squash = SQUASH_COMMIT.exec(firstLine);
  return squash?.[2] === undefined ? null : { number: squash[2], title: (squash[1] ?? "").trim(), branch: null };
}

/** The commits made on the main branch itself: the last one (the branch's head) and its first parents. */
function getMainline(commits: readonly ComparedCommit[]): ComparedCommit[] {
  const bySha = new Map(commits.map((commit) => [commit.sha, commit]));
  const mainline: ComparedCommit[] = [];
  for (let commit = commits.at(-1); commit !== undefined; commit = bySha.get(commit.parents[0] ?? "")) {
    mainline.push(commit);
    bySha.delete(commit.sha);
  }
  return mainline;
}

function isPackageUpdate(pull: MergedPullRequest): boolean {
  return UPDATE_TITLE_PATTERN.test(pull.title) || (pull.branch?.startsWith(UPDATE_BRANCH_PREFIX) ?? false);
}

/** What the main branch's own commits merged. */
export function getMergedChanges(commits: readonly ComparedCommit[]): MergedChanges {
  const byNumber = new Map<string, MergedPullRequest>();
  for (const commit of getMainline(commits)) {
    const pull = getMergedPullRequest(commit.message);
    if (pull !== null && !AUTOMATION_TITLE.test(pull.title)) {
      byNumber.set(pull.number, pull);
    }
  }
  const pulls = [...byNumber.values()];
  const changes = pulls.filter((pull) => !isPackageUpdate(pull));
  return {
    pullRequests: changes.length,
    packageUpdates: pulls.length - changes.length,
    hasSecurityFix: changes.some((pull) => SECURITY_TITLE.test(pull.title)),
  };
}
