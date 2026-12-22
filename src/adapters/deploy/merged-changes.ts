// The pull requests merged into the main branch since a release, from the commits the compare API lists: a GitHub
// merge commit ("Merge pull request #N from …") and a squash commit ("Title (#N)") both name their pull request on the
// first line. A commit that names none (a direct push, a merge of the main branch into a branch) is not counted, and
// neither is a commit a merged branch brought along: its subject may end in an issue's number.

const MERGE_COMMIT = /^Merge pull request #(\d+)\b/;
const SQUASH_COMMIT = /\(#(\d+)\)\s*$/;

function getPullRequestNumber(message: string): string | null {
  const firstLine = message.split("\n", 1)[0] ?? "";
  return MERGE_COMMIT.exec(firstLine)?.[1] ?? SQUASH_COMMIT.exec(firstLine)?.[1] ?? null;
}

export interface ComparedCommit {
  readonly sha: string;
  readonly message: string;
  /** The parents' shas; the first one is the branch the commit was made on. */
  readonly parents: readonly string[];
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

/** How many distinct pull requests the main branch's own commits name. */
export function countMergedPullRequests(commits: readonly ComparedCommit[]): number {
  const numbers = new Set(getMainline(commits).map((commit) => getPullRequestNumber(commit.message)).filter((number): number is string => number !== null));
  return numbers.size;
}
