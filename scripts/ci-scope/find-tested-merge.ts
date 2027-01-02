// Whether a push to master is a merge whose exact tree its pull request already tested green. Every doubt answers no,
// and then CI runs in full. Pure over `getJson`, which reads one path of the repository's REST API.

/** The ci.yml jobs a tested merge skips. `context-doctor` is not one of them: it runs on every push. */
export const SKIPPABLE_JOBS = ["gates", "e2e", "deploy-dry-run", "cli-package"] as const;

const PAGE_SIZE = 100;

export type TestedMerge = { isTested: boolean; reason: string };

export type FindTestedMergeOptions = {
  /** `<owner>/<name>` */
  repository: string;
  branch: string;
  sha: string;
  /** Jobs the pull request may have skipped: those its change has nothing to show in (is-skills-only-change.ts). */
  optionalJobs?: readonly string[];
  getJson: (path: string) => Promise<unknown>;
};

type Fields = Record<string, unknown>;

function toFields(value: unknown): Fields {
  return typeof value === "object" && value !== null ? (value as Fields) : {};
}

function toList(value: unknown): Fields[] {
  return Array.isArray(value) ? value.map(toFields) : [];
}

function isSameText(left: unknown, right: unknown): boolean {
  return typeof left === "string" && left !== "" && left === right;
}

function isSameRepository(left: unknown, right: string): boolean {
  return typeof left === "string" && left.toLowerCase() === right.toLowerCase();
}

function getTree(commit: Fields): unknown {
  return toFields(toFields(commit.commit).tree).sha;
}

function no(reason: string): TestedMerge {
  return { isTested: false, reason };
}

export async function findTestedMerge({ repository, branch, sha, optionalJobs = [], getJson }: FindTestedMergeOptions): Promise<TestedMerge> {
  const pulls = toList(await getJson(`/commits/${sha}/pulls?per_page=${PAGE_SIZE}`));
  const pull = pulls.find(
    (candidate) =>
      isSameText(candidate.merge_commit_sha, sha) &&
      typeof candidate.merged_at === "string" &&
      toFields(candidate.base).ref === branch &&
      isSameRepository(toFields(toFields(candidate.head).repo).full_name, repository),
  );
  const head = toFields(pull?.head).sha;
  if (!pull || typeof head !== "string") return no("the commit is not the merge of a pull request from this repository");
  const name = `pull request #${String(pull.number)}`;

  const [merged, tested] = (await Promise.all([getJson(`/commits/${sha}`), getJson(`/commits/${head}`)])).map(toFields);
  if (!merged || !tested || !isSameText(getTree(merged), getTree(tested))) return no(`the merge has another tree than ${name}`);

  // A pull request is tested merged with master as it was then. Only a head that holds master as it was at the merge
  // makes that tested tree this one.
  const parent = toList(merged.parents)[0]?.sha;
  const comparison = toFields(await getJson(`/compare/${String(parent)}...${head}?per_page=1`));
  if (comparison.behind_by !== 0) return no(`${name} did not hold the newest ${branch}`);

  const runs = toList(toFields(await getJson(`/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${head}&per_page=${PAGE_SIZE}`)).workflow_runs);
  const run = runs.sort((left, right) => Number(right.id) - Number(left.id))[0];
  if (!run || !isSameText(run.head_sha, head)) return no(`${name} has no CI run on its last commit`);
  if (run.status !== "completed" || run.conclusion !== "success") return no(`the CI run of ${name} is not green`);
  if (run.run_attempt !== 1) return no(`the CI run of ${name} was green only on a rerun`);

  const jobs = toList(toFields(await getJson(`/actions/runs/${String(run.id)}/jobs?per_page=${PAGE_SIZE}`)).jobs);
  const isPassed = (job: string) =>
    jobs.some(({ name: ran, conclusion }) => ran === job && (conclusion === "success" || (conclusion === "skipped" && optionalJobs.includes(job))));
  const missing = SKIPPABLE_JOBS.filter((job) => !isPassed(job));
  if (missing.length > 0) return no(`${name} did not run ${missing.join(", ")}`);

  return { isTested: true, reason: `${name} tested this tree green: ${String(run.html_url)}` };
}
