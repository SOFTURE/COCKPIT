// Whether a change moves only the development skills: the installed skills, their version and `context/`. None of it
// reaches the app, so the browser tests and the deploy dry run have nothing to find. Every doubt answers no. Pure over
// `readFile`, which reads one path before or after the change.
import { isDeepStrictEqual } from "node:util";

/** The ci.yml jobs such a pull request skips; `gates`, `cli-package` and `context-doctor` always run. */
export const APP_ONLY_JOBS = ["e2e", "deploy-dry-run"] as const;

const SKILLS_PACKAGE = "@softure-ai/skills";
const FREE_FOLDERS = [".claude/skills/", "context/"];
const FREE_FILES = new Set([".claude/softure-skills.json", "AGENTS.md"]);
/** Files that carry the skills' version among other things: only that version may differ. */
const WORKFLOWS = new Set([
  ".github/workflows/ci.yml",
  ".github/workflows/ci-usage.yml",
  ".github/workflows/roadmap-sync.yml",
]);

const PINNED_SKILLS = /@softure-ai\/skills@\d+\.\d+\.\d+(?![\w.+-])/g;
const VERSION = /^\d+\.\d+\.\d+$/;
const VERSION_RANGE = /^[\^~]?\d+\.\d+\.\d+$/;

export type Side = "before" | "after";

export type SkillsOnlyChangeOptions = {
  /** Every path the change adds, edits or removes; a rename is both of its paths. */
  changedFiles: readonly string[];
  readFile: (side: Side, path: string) => string;
};

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The manifest without the skills' version range, or null when that range is not a plain registry version. */
function withoutSkillsRange(manifest: unknown): Fields | null {
  if (!isFields(manifest) || !isFields(manifest.devDependencies)) return null;
  const { [SKILLS_PACKAGE]: range, ...devDependencies } = manifest.devDependencies;
  return typeof range === "string" && VERSION_RANGE.test(range) ? { ...manifest, devDependencies } : null;
}

/** The lockfile without the skills' version, or null when the skills do not come from the npm registry. */
function withoutSkillsVersion(lockfile: unknown): Fields | null {
  if (!isFields(lockfile) || !isFields(lockfile.packages)) return null;
  const path = `node_modules/${SKILLS_PACKAGE}`;
  const { "": root, [path]: skills, ...packages } = lockfile.packages;
  const bareRoot = withoutSkillsRange(root);
  if (!bareRoot || !isFields(skills)) return null;
  const { version, resolved, integrity, ...rest } = skills;
  if (typeof version !== "string" || !VERSION.test(version) || typeof integrity !== "string") return null;
  if (resolved !== `https://registry.npmjs.org/${SKILLS_PACKAGE}/-/skills-${version}.tgz`) return null;
  return { ...lockfile, packages: { ...packages, "": bareRoot, [path]: rest } };
}

function withoutPinnedSkills(workflow: string): string {
  return workflow.replaceAll(PINNED_SKILLS, SKILLS_PACKAGE);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isAllowed(path: string, readFile: SkillsOnlyChangeOptions["readFile"]): boolean {
  if (FREE_FILES.has(path) || FREE_FOLDERS.some((folder) => path.startsWith(folder))) return true;
  if (WORKFLOWS.has(path)) return withoutPinnedSkills(readFile("before", path)) === withoutPinnedSkills(readFile("after", path));
  const strip = path === "package.json" ? withoutSkillsRange : path === "package-lock.json" ? withoutSkillsVersion : null;
  if (!strip) return false;
  const before = strip(parseJson(readFile("before", path)));
  return before !== null && isDeepStrictEqual(before, strip(parseJson(readFile("after", path))));
}

/** The first changed file that is not the skills' own, or null when there is none. */
export function findOtherChange({ changedFiles, readFile }: SkillsOnlyChangeOptions): string | null {
  return changedFiles.find((path) => !isAllowed(path, readFile)) ?? null;
}
