// A fake forge for the e2e: a few fictional repositories answering the reads COCKPIT makes (the token's repository
// list, state, cockpit issues, latest release, releases with their deploy reports, closed pull requests, workflow runs, the deploy
// workflow's runs, the `context-doctor` check run and jobs) and its one write, creating a cockpit issue.
// `GET /__issues/<owner>/<name>` (no token) lists what was created, for assertions. Under `/slow-list` the same
// forge answers with the token's repository list delayed (e2e/slow-repository-list.spec.ts), and each repository's
// workflow list later still (e2e/slow-workflow-list.spec.ts). Under `/grafana` it also plays
// the observability backend: Grafana's rules API answering the states of the fictional projects' alert rules and their state history; under
// `/npm` the npm registry's dist-tags of the fictional SOFTURE packages (CT-1). Under `/anthropic` it plays the routines
// API (CT-10): `POST /anthropic/v1/claude_code/routines/<id>/fire` with the fictional token answers 200 (the flaky
// trigger answers 503 once first); `GET /__fires/<id>` lists what each trigger received, for assertions. It lists a
// repository's workflows and takes its workflow dispatches (WD-1); `GET /__dispatches/<owner>/<name>` lists them. Each
// dispatch starts a run that `GET /repos/<owner>/<name>/actions/runs/<id>` answers as in progress until
// `POST /__runs/<owner>/<name>/<id>` starts it (`{ "status": "in_progress" }`) or finishes it with a conclusion (WD-3).
// `POST /__label-hold/<owner>/<name>` holds that repository's label reads until `DELETE` on the same path (at most
// LABEL_HOLD_MS); `GET` on it says how many reads wait, so a test can act while an answer is on its way.
// `POST /__refuse-state/<owner>/<name>` refuses that repository's state from then on (`contents=read`).
// Run: `npx tsx e2e/fake-forge.ts` (port FAKE_FORGE_PORT, default 3101).
import type { IncomingMessage, ServerResponse } from "node:http";
import { RULES_FILE_PATHS } from "../src/adapters/observability/find-grafana-folder.ts";
import {
  createLogCountAnswer,
  createLogLinesAnswer,
  createLogSeriesAnswer,
  createRuleHistoryAnswer,
  createRulesFile,
  createRuleStatesAnswer,
  type FixtureRuleState,
  type FixtureStateChange,
} from "../tests/support/grafana-fixture.ts";
import { createReleaseBody, deployRun, platformDeployment, platformStatus } from "../tests/support/deploy-fixture.ts";
import { createStateFixture } from "../tests/support/state-fixture.ts";
import { createFakeForgeServer } from "./fake-forge-server.ts";
import {
  E2E_EXTRA_FORGE_TOKEN,
  E2E_FLAKY_TRIGGER,
  E2E_FORGE_TOKEN,
  E2E_GRAFANA_PATH,
  E2E_GRAFANA_TOKEN,
  E2E_LOGS_DATASOURCE_UID,
  E2E_ROUTINE_TOKEN,
  E2E_ROUTINES_PATH,
  FAKE_FORGE_PORT,
  FAKE_SERVICES_PORT,
  GROUP_OWNER_REPOSITORIES,
  GROUPED_LIST_REPOSITORIES,
  GROUPED_OTHER_REPOSITORIES,
  PACKAGES_TABS_REPOSITORIES,
  GROUPED_PICKER_REPOSITORIES,
  GROUPED_SIDEBAR_REPOSITORIES,
  PICK_REPOSITORIES,
  SEND_REPOSITORIES,
  PLAN_REPOSITORIES,
  SLOW_LIST_DELAY_MS,
  SLOW_LIST_PATH,
  SLOW_WORKFLOWS_DELAY_MS,
  FAKE_FORGE_ORIGIN,
  TO_RELEASE_REPOSITORIES,
} from "./fixtures.ts";

const QUALITY_WORKFLOW = { path: ".github/workflows/quality.yml", name: "Quality review" } as const;
const NIGHTLY_WORKFLOW = { path: ".github/workflows/nightly.yml", name: "Nightly" } as const;

/** The quality review's file (WD-2): a required text input with a default, a required choice, and an optional boolean. */
function qualityWorkflowFile({ hasDryRun }: { readonly hasDryRun: boolean }): string {
  return [
    "name: Quality review",
    "on:",
    "  workflow_dispatch:",
    "    inputs:",
    "      scope:",
    "        description: What the review covers",
    "        required: true",
    "        default: all",
    "      level:",
    "        description: How deep to look",
    "        type: choice",
    "        required: true",
    "        options: [quick, thorough]",
    ...(hasDryRun ? ["      dry_run:", "        type: boolean", "        default: false"] : []),
    "jobs: {}",
    "",
  ].join("\n");
}

interface FakeRepository {
  readonly fullName: string;
  readonly hasState: boolean;
  /** The state file served; a valid version 2 state unless set. */
  readonly state?: unknown;
  /** Paths (after `/repos/<owner>/<name>`) refused with 403, with the permission the forge names. */
  readonly refused: Readonly<Record<string, string>>;
  /** The latest release (`releases/latest`); the newest of `releases` that is no draft or prerelease unless set, else 404. */
  readonly release?: { readonly tag_name: string; readonly published_at: string };
  /** The main branch's workflow runs, newest first. */
  readonly runs?: readonly unknown[];
  /** The issue labels the repository has; `["cockpit"]` unless set. */
  readonly issueLabels?: readonly string[];
  /** The `context-doctor` check runs on the main branch's head; none unless set. */
  readonly doctorRuns?: readonly unknown[];
  /** Annotations per check run id. */
  readonly annotations?: Readonly<Record<string, readonly unknown[]>>;
  /** Jobs per workflow run id. */
  readonly jobs?: Readonly<Record<string, readonly unknown[]>>;
  /** Plain-text job logs per job id, served behind a redirect like the forge's signed log URL; none answers 404. */
  readonly jobLogs?: Readonly<Record<string, string>>;
  /** Closed pull requests on the main branch (`/pulls`), most recently updated first; none unless set. */
  readonly pulls?: readonly unknown[];
  /** Releases (`/releases`), newest first; none unless set. */
  readonly releases?: readonly unknown[];
  /** The project's alert rules file at `rulesFilePath`; none answers 404 at every known path. */
  readonly rulesFile?: unknown;
  /** Where the rules file is kept (GH-1); `ops/grafana/rules.json` unless set. */
  readonly rulesFilePath?: (typeof RULES_FILE_PATHS)[number];
  /** `context/workflow.json`, served raw like the state; none answers 404. */
  readonly workflowFile?: unknown;
  /** Only the second owner's token (E2E_EXTRA_FORGE_TOKEN) reads it; the first token's answer is 404 (CT-6). */
  readonly ownerToken?: "extra";
  /** The runs of `.github/workflows/deploy.yml`; none answers 404 (no deploy workflow). */
  readonly deployRuns?: readonly unknown[];
  /** The deployments a hosting platform records (`/deployments`), newest first; none answers 404. */
  readonly platformDeployments?: readonly unknown[];
  /** Each deployment's statuses (`/deployments/<id>/statuses`), newest first, by deployment id. */
  readonly platformStatuses?: Readonly<Record<string, readonly unknown[]>>;
  /** Text files served through the contents API (base64), by path. */
  readonly files?: Readonly<Record<string, string>>;
  /** JSON files served raw through the contents API (as `getJsonFile` asks for them), by path. */
  readonly rawFiles?: Readonly<Record<string, unknown>>;
  /** Workflow runs at a commit (`/actions/runs?head_sha=`), by sha; none unless set. */
  readonly headRuns?: Readonly<Record<string, readonly unknown[]>>;
  /** Text files at one ref (`?ref=`), by ref then path; served before `files`. */
  readonly filesAtRef?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** JSON files served raw at one ref (`?ref=`), by ref then path; served before `rawFiles`. */
  readonly rawFilesAtRef?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /** Compare answers (`/compare/<base>...<head>`), by `<base>...<head>`; none answers 404. */
  readonly compare?: Readonly<Record<string, { readonly ahead_by: number; readonly behind_by?: number; readonly commits: readonly unknown[]; readonly files?: readonly unknown[] }>>;
  /** The repository's active workflows (`/actions/workflows`); none answers 404. */
  readonly workflows?: readonly { readonly path: string; readonly name: string }[];
  /** Every dispatch is turned down with a 422, as for a workflow without `workflow_dispatch`. */
  readonly rejectsDispatch?: boolean;
  /** Served instead of `state` once this many issues were created in the repository: an answered entry leaves the queue. */
  readonly stateAfterIssues?: { readonly count: number; readonly state: unknown };
  /** Cockpit issues the repository has before the run (numbered from 101, so created ones never clash); none unless set. */
  readonly presetIssues?: readonly CreatedIssue[];
}

/** What the forge answers as the latest release: never a draft or a prerelease. */
function findLatestRelease({ release, releases }: FakeRepository): unknown {
  const listed = (releases ?? []) as readonly { readonly draft?: boolean; readonly prerelease?: boolean }[];
  return release ?? listed.find((candidate) => candidate.draft !== true && candidate.prerelease !== true);
}

interface CreatedIssue {
  readonly number: number;
  readonly title: string;
  readonly body: string;
  readonly labels: readonly string[];
  readonly createdAt: string;
  /** Set once a test closed the issue (`POST /__issues/<owner>/<name>/<number>/close`). */
  readonly closedAt?: string;
}

/** A workflow run as the forge lists it. */
function workflowRun(workflow: "ci" | "quality-review", conclusion: string, createdAt: string) {
  return {
    name: workflow,
    path: `.github/workflows/${workflow}.yml`,
    status: "completed",
    conclusion,
    html_url: `${FAKE_FORGE_ORIGIN}/runs/${workflow}-${createdAt}`,
    created_at: createdAt,
    updated_at: createdAt,
  };
}

/** A `context-doctor` check run (or job) as the forge lists it. */
function doctorRun(id: number, status: string, conclusion: string | null) {
  return {
    id,
    name: "context-doctor",
    status,
    conclusion,
    html_url: `${FAKE_FORGE_ORIGIN}/checks/${String(id)}`,
    started_at: "2026-11-05T10:00:00Z",
    output: { annotations_count: conclusion === "failure" ? 3 : 0 },
  };
}

/** The overview's fictional projects: one per status (eta-app above waits for the owner too). */
const OVERVIEW_REPOSITORIES: readonly FakeRepository[] = [
  {
    // One job of 12,000 minutes on Ubicloud this month: 15.05 USD, past the first threshold of the CI budget (FR-18).
    fullName: "example-org/ci-cost-app",
    hasState: true,
    refused: {},
    runs: [{ id: 9700, name: "ci", path: ".github/workflows/ci.yml", status: "completed", conclusion: "success", html_url: "https://github.com/example-org/ci-cost-app/actions/runs/9700", created_at: new Date().toISOString(), updated_at: new Date().toISOString() }],
    jobs: {
      "9700": [
        { id: 97001, run_id: 9700, name: "e2e", workflow_name: "ci", status: "completed", conclusion: "success", started_at: new Date().toISOString(), completed_at: new Date(Date.now() + 12_000 * 60_000).toISOString(), labels: ["ubicloud-standard-2"], runner_group_name: null, runner_name: "ubicloud-1", html_url: "https://github.com/example-org/ci-cost-app/actions/runs/9700" },
      ],
    },
  },
  {
    fullName: "example-org/kappa-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "kappa-app", owner_queue: [] }),
    runs: [workflowRun("ci", "failure", "2026-11-05T10:00:00Z"), workflowRun("ci", "success", "2026-11-04T10:00:00Z")],
    doctorRuns: [doctorRun(71, "completed", "failure")],
    annotations: { "71": [{ title: "context-doctor failure codes", message: "archive.unstamped (1), roadmap.stale (2)" }] },
  },
  // A fine-grained token cannot read check runs: the failing doctor job's codes come from its log line.
  {
    fullName: "example-org/doctor-log-app",
    hasState: true,
    refused: { "/commits/main/check-runs": "checks=read" },
    state: createStateFixture({ project: "doctor-log-app", owner_queue: [] }),
    runs: [{ ...workflowRun("ci", "success", "2026-11-05T12:00:00Z"), id: 521, head_sha: "d0c7012" }],
    jobs: { "521": [{ ...doctorRun(522, "completed", "failure"), output: { annotations_count: 0 } }] },
    jobLogs: {
      "522": [
        "2026-11-05T12:01:00.1000000Z ##[group]Run npx softure-skills doctor",
        "2026-11-05T12:01:02.2000000Z ::error title=context-doctor failure codes::roadmap-left (1), state-stale (2)",
        "2026-11-05T12:01:02.2100000Z context-doctor failure codes: roadmap-left (1), state-stale (2)",
        "2026-11-05T12:01:02.3000000Z ##[error]Process completed with exit code 1.",
        "",
      ].join("\n"),
    },
  },
  // CT-7: checks run on pull requests only (`checks.yml`, `tests.yml`), so the main branch has no CI run.
  {
    fullName: "example-org/pr-checks-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "pr-checks-app", owner_queue: [] }),
    pulls: [
      {
        number: 12,
        title: "Add search",
        html_url: `${FAKE_FORGE_ORIGIN}/example-org/pr-checks-app/pull/12`,
        merged_at: "2026-11-05T09:00:00Z",
        head: { sha: "feed12" },
        user: { login: "example-dev" },
      },
    ],
    headRuns: {
      feed12: [
        { id: 1201, name: "checks", path: ".github/workflows/checks.yml", status: "completed", conclusion: "failure", html_url: `${FAKE_FORGE_ORIGIN}/runs/pr-checks-1201`, created_at: "2026-11-05T08:00:00Z", updated_at: "2026-11-05T08:10:00Z" },
        { id: 1202, name: "tests", path: ".github/workflows/tests.yml", status: "completed", conclusion: "success", html_url: `${FAKE_FORGE_ORIGIN}/runs/pr-tests-1202`, created_at: "2026-11-05T08:00:00Z", updated_at: "2026-11-05T08:20:00Z" },
      ],
    },
    // The failed run really ran: a failed run with no job never started and is no red CI (#326).
    jobs: { "1201": [{ id: 12011, name: "checks", status: "completed", conclusion: "failure" }] },
  },
  {
    fullName: "example-org/xi-app",
    hasState: true,
    // A fine-grained token cannot read check runs: the doctor comes from the jobs of the run at the head.
    refused: { "/commits/main/check-runs": "checks=read" },
    state: createStateFixture({ project: "xi-app" }),
    runs: [{ ...workflowRun("ci", "success", "2026-11-05T11:00:00Z"), id: 501, head_sha: "c0ffee1" }],
    jobs: { "501": [{ ...doctorRun(502, "completed", "success"), name: "context-doctor" }] },
  },
  {
    fullName: "example-org/nu-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "nu-app", owner_queue: [], updated_at: "2026-11-01T10:00:00Z" }),
  },
  {
    fullName: "example-org/lambda-app",
    hasState: true,
    refused: {},
    // Changed just now: open work within the stall threshold.
    state: createStateFixture({ project: "lambda-app", owner_queue: [], updated_at: new Date().toISOString() }),
    doctorRuns: [doctorRun(81, "in_progress", null)],
  },
  {
    fullName: "example-org/mu-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "mu-app",
      owner_queue: [],
      active_roadmap: null,
      queued: [{ slug: "mu-v2", title: "Mu v2", status: "queued", path: "context/foundation/roadmaps/mu-v2.md", start_condition: null, done: 0, total: 4, items: [] }],
    }),
    release: { tag_name: "v1.4.0", published_at: "2026-11-03T12:00:00Z" },
    runs: [workflowRun("quality-review", "success", "2026-11-06T09:00:00Z"), workflowRun("ci", "success", "2026-11-05T09:00:00Z")],
    doctorRuns: [doctorRun(91, "completed", "success")],
  },
];

/** The project page's fictional projects (FR-10). */
function pageItem(id: string, outcome: string, status: string, stage: string | null = null, detail: string | null = null) {
  return { id, change_id: `omicron-${id.toLowerCase()}`, outcome, status, stage, since: stage === null ? null : "2026-11-18", detail, prerequisites: [], mode: "autonomous" };
}

/** Omicron's roadmap files, as `softure-roadmap` writes them, for the roadmap view. */
const OMICRON_ROADMAP = `---
project: "omicron-app"
roadmap: omicron-v1
version: 2
status: ready
updated: 2026-11-18
---

# Roadmap omicron-v1: notes you can find and share

> Run-wide orders, read by orchestrators (not parsed):
> - Release: after OM-8
> - Parallelism: up to 2 at once
> - Owner at the keyboard (\`Mode: owner\`): OM-7

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **OM-1** | \`omicron-om-1\` | notes are stored | — | autonomous | done |
| **OM-2** | \`omicron-om-2\` | notes are edited | OM-1 | autonomous | done |
| **OM-3** | \`omicron-om-3\` | notes are listed | OM-1 | autonomous | done |
| **OM-4** | \`omicron-om-4\` | Search across notes | OM-3 | autonomous | in_progress (implement 2/3, since 2026-11-18) |
| **OM-5** | \`omicron-om-5\` | Export to a file | OM-3 | autonomous | ready_to_merge |
| **OM-6** | \`omicron-om-6\` | Share a read-only link | OM-4 | autonomous | blocked (waits for an upstream fix) |
| **OM-7** | \`omicron-om-7\` | Tags on notes | OM-3 | autonomous | ready |
| **OM-8** | \`omicron-om-8\` | First release | OM-4, OM-5, OM-6, OM-7 | autonomous | ready |

## Items

### OM-4: Search across notes
- **Change ID:** \`omicron-om-4\`
- **Status:** in_progress
- **Outcome:** the owner finds any note by a word in its title or body,
  ranked by how recently it changed.
- **Prerequisites:** OM-3
- **Size:** M
- **Unknowns:**
  - Which index fits the note volume? (owner: research; blocks: no)
- **Risk:** search is the first proof of the product.

### OM-6: Share a read-only link
- **Change ID:** \`omicron-om-6\`
- **Status:** blocked
- **Outcome:** a note is shared through a read-only link.
- **Prerequisites:** OM-4
- **Size:** S

## Before the next release
- [ ] **OM-8**: set the \`SHARE_SECRET\` in production
- [x] **OM-1**: create the storage bucket

## Owner decisions and checks
- [ ] **OM-6**: approve the sharing scope
`;

const OMICRON_V2_ROADMAP = `---
roadmap: omicron-v2
status: queued
---

# Roadmap omicron-v2: notes for teams

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **OV-1** | \`omicron-ov-1\` | a shared space per team (\`src/teams/\`, one table, as \`docs/teams.md\` describes) where every teammate sees the notes shared with the team, ranked by the last change; a teammate who leaves stops seeing them at once. **Owner step:** create the \`TEAM_INVITE_SECRET\` in production; until then invitations answer "not configured". **PRD refs:** a new FR written by the item | — | autonomous | proposed |
| **OV-2** | \`omicron-ov-2\` | teammates comment on notes | OV-1 | autonomous | proposed |

## Items

### OV-1: shared notes per team
- **Change:** \`omicron-ov-1\`
- **Priority:** P1
- **Feedback:** the owner's message of 2026-11-07 (<!-- language: pl -->"zespoly widza notatki"<!-- /language -->); the mockup's "Team" screen. **PRD refs:** a new FR written by the item
- **Depends on:** —
- **Files:** \`src/teams/\` (new), \`src/app/api/\` (a route), \`docs/teams.md\`, their tests
`;

const PROJECT_PAGE_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/omicron-app",
    hasState: true,
    refused: {},
    files: { "context/foundation/roadmap.md": OMICRON_ROADMAP, "context/foundation/roadmaps/omicron-v2.md": OMICRON_V2_ROADMAP },
    state: createStateFixture({
      project: "omicron-app",
      active_roadmap: {
        slug: "omicron-v1",
        title: "Omicron v1",
        status: "ready",
        version: "2",
        path: "context/foundation/roadmap.md",
        done: 3,
        total: 8,
        items: [
          pageItem("OM-4", "Search across notes", "in_progress", "implement 2/3", "phase 2 of 3"),
          pageItem("OM-5", "Export to a file", "ready_to_merge"),
          pageItem("OM-6", "Share a read-only link", "blocked", null, "waits for an upstream fix"),
          pageItem("OM-7", "Tags on notes", "ready"),
          pageItem("OM-8", "First release", "ready"),
        ],
      },
      queued: [
        { slug: "omicron-v2", title: "Omicron v2", status: "queued", path: "context/foundation/roadmaps/omicron-v2.md", start_condition: "after omicron-v1 is released", done: 0, total: 5, items: [] },
      ],
      open_changes: [
        { change_id: "omicron-om-4", title: "Search across notes", status: "implementing", roadmap_item: "OM-4", updated: "2026-11-19", stage: "implement 2/3" },
        { change_id: "fix-note-dates", title: "Fix the dates of imported notes", status: "planned", roadmap_item: null, updated: "2026-11-18", stage: null },
      ],
      owner_queue: [
        { id: "oq-omicron-1", kind: "decision", source: "context/foundation/roadmap.md", item: "OM-6", since: "2026-11-12", text: "Approve the omicron-app sharing scope" },
      ],
    }),
  },
  {
    fullName: "example-org/pi-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "pi-app", owner_queue: [] }),
  },
  {
    fullName: "example-org/rho-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "rho-app", owner_queue: [], active_roadmap: null }),
  },
];


/** The later roadmap of a fictional project, as the skills write it (WORKFLOW §5.1), for promoting to work. */
const LATER_ROADMAP = `---
roadmap: later
status: waiting
version: 1
updated: 2026-11-25
---

# Roadmap later: put off by the owner

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **LT-1** | \`later-lt-1\` | customer quotes on the home page | — | autonomous | blocked (owner: someday; quotes and consent) |
| **LT-2** | \`later-lt-2\` | tracked links in the profiles | — | autonomous | blocked (owner: paste the links) |
| **LT-3** | \`later-lt-3\` | an old idea | — | autonomous | done |

## Items

### LT-1: Customer quotes
- **Change ID:** \`later-lt-1\`
- **Outcome:** the home page shows two or three customer quotes with their consent.
- **Size:** S

### LT-2: Tracked profile links
- **Change ID:** \`later-lt-2\`
- **Outcome:** tracked links in the profiles.
- **Size:** S
`;

/** Promoting to work (the later roadmap's view): one project with a later roadmap and no active one. */
const PROMOTE_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/later-app",
    hasState: true,
    refused: {},
    files: { "context/foundation/roadmaps/roadmap-later.md": LATER_ROADMAP },
    state: createStateFixture({
      project: "later-app",
      owner_queue: [],
      active_roadmap: null,
      open_changes: [],
      queued: [{ slug: "later", title: "Roadmap later: put off by the owner", status: "waiting", path: "context/foundation/roadmaps/roadmap-later.md", start_condition: null, done: 1, total: 3, items: [] }],
    }),
  },
];

/**
 * The health projects (FR-17, GH-1): firing, quiet, rules never applied, no rules file and no folder; a rules file at
 * `grafana/alert-rules.json` (firing), and no rules file but a folder named after the repository (quiet).
 */
const HEALTH_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/upsilon-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "upsilon-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    rulesFile: createRulesFile("upsilon-alerts", [
      { uid: "upsilon-silent", title: "Upsilon app silent" },
      { uid: "upsilon-errors", title: "Upsilon app logs errors" },
    ]),
  },
  {
    fullName: "example-org/phi-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "phi-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    rulesFile: createRulesFile("phi-alerts", [{ uid: "phi-silent", title: "Phi app silent" }]),
  },
  {
    fullName: "example-org/chi-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "chi-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    rulesFile: createRulesFile("chi-alerts", [{ uid: "chi-silent", title: "Chi app silent" }]),
  },
  {
    fullName: "example-org/psi-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "psi-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
  },
  {
    fullName: "example-org/sigma-health-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "sigma-health-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    rulesFilePath: "grafana/alert-rules.json",
    rulesFile: createRulesFile("sigma-alerts", [{ uid: "sigma-silent", title: "Sigma app silent" }]),
  },
  {
    fullName: "example-org/lambda-health-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "lambda-health-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
  },
  // GH-2: no rules file and no folder by its name; an admin points it at the folder `omega-alerts` by hand.
  {
    fullName: "example-org/omega-health-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "omega-health-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
  },
];

/**
 * The Monitoring projects (MON-1): one whose logs have ERROR and WARN records in both windows, one whose folder logged
 * nothing, and one with no folder at all.
 */
const MONITORING_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/monitor-busy-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "monitor-busy-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    rulesFile: createRulesFile("monitor-busy-alerts", [{ uid: "monitor-busy-silent", title: "Monitor busy app silent" }]),
  },
  {
    fullName: "example-org/monitor-quiet-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "monitor-quiet-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    rulesFile: createRulesFile("monitor-quiet-alerts", [{ uid: "monitor-quiet-silent", title: "Monitor quiet app silent" }]),
  },
  {
    // MON-3: a folder with a rule in every state (one firing, so the project reads broken).
    fullName: "example-org/monitor-alerts-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "monitor-alerts-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    rulesFile: createRulesFile("monitor-alerting", [{ uid: "monitor-alerts-silent", title: "Alerts app silent" }]),
  },
  {
    fullName: "example-org/monitor-blank-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "monitor-blank-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
  },
];

// The release report links its run as GitHub does, over https (the report parser reads only https links).
const deployRunUrl = (name: string, id: number) => `https://github.com/example-org/${name}/actions/runs/${String(id)}`;

/** The deploy projects (FR-17): deployed and verified, a failed redeploy over an earlier release, no deploy workflow. */
const DEPLOY_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/omega-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "omega-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    deployRuns: [deployRun({ id: 701, event: "release", headBranch: "v2.1.0", createdAt: "2026-11-20T08:00:00Z", htmlUrl: deployRunUrl("omega-app", 701) })],
    releases: [
      {
        tag_name: "v2.1.0",
        html_url: `${FAKE_FORGE_ORIGIN}/example-org/omega-app/releases/v2.1.0`,
        published_at: "2026-11-20T07:55:00Z",
        body: createReleaseBody([{ when: "2026-11-20 08:06", result: "deployed", verify: "success", runUrl: deployRunUrl("omega-app", 701) }]),
      },
    ],
  },
  {
    fullName: "example-org/omega-web",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "omega-web", owner_queue: [], active_roadmap: null, open_changes: [] }),
    deployRuns: [
      deployRun({ id: 802, event: "workflow_dispatch", headBranch: "main", conclusion: "failure", createdAt: "2026-11-21T09:00:00Z", htmlUrl: deployRunUrl("omega-web", 802) }),
      deployRun({ id: 801, event: "release", headBranch: "v1.0.0", createdAt: "2026-11-18T09:00:00Z", htmlUrl: deployRunUrl("omega-web", 801) }),
    ],
    releases: [
      {
        tag_name: "v1.1.0",
        html_url: `${FAKE_FORGE_ORIGIN}/example-org/omega-web/releases/v1.1.0`,
        published_at: "2026-11-21T08:55:00Z",
        body: createReleaseBody([{ when: "2026-11-21 09:04", result: { failedAt: "migrate" }, verify: "skipped", runUrl: deployRunUrl("omega-web", 802) }]),
      },
      {
        tag_name: "v1.0.0",
        html_url: `${FAKE_FORGE_ORIGIN}/example-org/omega-web/releases/v1.0.0`,
        published_at: "2026-11-18T08:55:00Z",
        body: createReleaseBody([{ when: "2026-11-18 09:05", result: "deployed", verify: "success", runUrl: deployRunUrl("omega-web", 801) }]),
      },
    ],
  },
  {
    fullName: "example-org/omega-docs",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "omega-docs", owner_queue: [], active_roadmap: null, open_changes: [] }),
  },
  // A site a hosting platform deploys (no deploy workflow): the newest production deployment failed, the one before
  // it is live; a newer preview is ignored.
  {
    fullName: "example-org/omega-site",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "omega-site", owner_queue: [], active_roadmap: null, open_changes: [] }),
    platformDeployments: [
      platformDeployment({ id: 9003, sha: "c3c3c3c3c3c3c3", environment: "Preview", createdAt: "2026-11-30T12:00:00Z" }),
      platformDeployment({ id: 9002, sha: "b2b2b2b2b2b2b2", createdAt: "2026-11-30T10:00:00Z" }),
      platformDeployment({ id: 9001, sha: "a1a1a1a1a1a1a1", createdAt: "2026-11-29T10:00:00Z" }),
    ],
    platformStatuses: {
      "9002": [platformStatus({ state: "failure", createdAt: "2026-11-30T10:02:00Z", logUrl: "https://platform.example.test/example-org/omega-site/9002" })],
      "9001": [
        platformStatus({
          state: "success",
          createdAt: "2026-11-29T10:01:00Z",
          logUrl: "https://platform.example.test/example-org/omega-site/9001",
          environmentUrl: "https://omega-site-9001.platform.example.test",
        }),
      ],
    },
  },
];

/** CT-2: what waits for the next deploy, from the compose file at the deployed tag and on main, and the commits since. */
const HARBOR_COMPOSE = [
  "services:",
  "  app:",
  "    environment:",
  "      DATABASE_URL: postgresql://app:${APP_PASSWORD:?}@postgres:5432/app",
  "      APP_ORIGIN: https://${APP_HOST:?}",
  "      LOG_LEVEL: ${LOG_LEVEL:-info}",
  "",
].join("\n");

function harborRepository(name: string, waiting: Pick<FakeRepository, "compare" | "filesAtRef">): FakeRepository {
  return {
    fullName: `example-org/${name}`,
    hasState: true,
    refused: {},
    state: createStateFixture({ project: name, owner_queue: [], active_roadmap: null, open_changes: [] }),
    deployRuns: [deployRun({ id: 901, event: "release", headBranch: "v3.0.0", createdAt: "2026-11-22T08:00:00Z", htmlUrl: deployRunUrl(name, 901) })],
    releases: [
      {
        tag_name: "v3.0.0",
        html_url: `${FAKE_FORGE_ORIGIN}/example-org/${name}/releases/v3.0.0`,
        published_at: "2026-11-22T07:50:00Z",
        body: createReleaseBody([{ when: "2026-11-22 08:06", result: "deployed", verify: "success", runUrl: deployRunUrl(name, 901) }]),
      },
    ],
    ...waiting,
  };
}

/** Commits made on the main branch one after another, oldest first, as the compare API lists them. */
const commitsOnMain = (...messages: readonly string[]) => messages.map((message, index) => ({ sha: `c${String(index)}`, commit: { message }, parents: [{ sha: `c${String(index - 1)}` }] }));
const mergeMessage = (number: number) => `Merge pull request #${String(number)} from example-org/change-${String(number)}\n\nChange ${String(number)}`;

/** Up to date; three merged pull requests (one direct push not counted); a compose file that gained a required secret. */
const HARBOR_REPOSITORIES: readonly FakeRepository[] = [
  harborRepository("harbor-app", {
    compare: { "v3.0.0...main": { ahead_by: 0, commits: [] } },
    filesAtRef: { main: { "docker/prod/docker-compose.yml": HARBOR_COMPOSE }, "v3.0.0": { "docker/prod/docker-compose.yml": HARBOR_COMPOSE } },
  }),
  harborRepository("harbor-web", {
    compare: { "v3.0.0...main": { ahead_by: 4, commits: commitsOnMain(mergeMessage(41), "Fix a typo", mergeMessage(42), "Add search (#43)") } },
    filesAtRef: { main: { "docker/prod/docker-compose.yml": HARBOR_COMPOSE }, "v3.0.0": { "docker/prod/docker-compose.yml": HARBOR_COMPOSE } },
  }),
  harborRepository("harbor-api", {
    compare: { "v3.0.0...main": { ahead_by: 1, commits: commitsOnMain(mergeMessage(7)) } },
    filesAtRef: {
      main: { "docker/prod/docker-compose.yml": `${HARBOR_COMPOSE}      MAIL_KEY_SECRET: \${MAIL_KEY_SECRET:?}\n` },
      "v3.0.0": { "docker/prod/docker-compose.yml": HARBOR_COMPOSE },
    },
  }),
];

/**
 * What the fake Grafana reports: upsilon fires, phi is quiet, chi's rules were never applied; sigma fires (one rule
 * its file does not list), the folder named after lambda-health-app is quiet, and the folder omega-alerts (set by hand
 * for omega-health-app, GH-2) is quiet.
 */
const RULE_STATES: readonly FixtureRuleState[] = [
  { uid: "sigma-silent", title: "Sigma app silent", state: "inactive", folderUid: "sigma-alerts" },
  { uid: "sigma-added-by-hand", title: "Sigma app slow", state: "firing", folderUid: "sigma-alerts" },
  { uid: "lambda-down", title: "Lambda app down", state: "inactive", folderUid: "lambda-health-app" },
  { uid: "omega-down", title: "Omega app down", state: "inactive", folderUid: "omega-alerts" },
  { uid: "upsilon-silent", title: "Upsilon app silent", state: "firing", folderUid: "upsilon-alerts" },
  { uid: "upsilon-errors", title: "Upsilon app logs errors", state: "inactive", folderUid: "upsilon-alerts" },
  { uid: "phi-silent", title: "Phi app silent", state: "inactive", folderUid: "phi-alerts" },
  { uid: "monitor-busy-silent", title: "Monitor busy app silent", state: "inactive", folderUid: "monitor-busy-alerts" },
  { uid: "monitor-quiet-silent", title: "Monitor quiet app silent", state: "inactive", folderUid: "monitor-quiet-alerts" },
];

/**
 * MON-3: the rules of monitor-alerts-app's folder in every state, their instances as minutes before the request, and
 * their state history (minutes back, as Grafana names the states). The error series' history is refused (403).
 */
interface AlertFixture {
  readonly uid: string;
  readonly title: string;
  readonly state: string;
  readonly health?: string;
  readonly instance: { readonly state: string; readonly minutesBack: number };
  readonly history: readonly { readonly minutesBack: number; readonly previous: string; readonly current: string }[] | null;
}

const ALERT_FIXTURES: readonly AlertFixture[] = [
  {
    uid: "monitor-alerts-silent",
    title: "Alerts app silent",
    state: "inactive",
    instance: { state: "Normal", minutesBack: 2_880 },
    history: [
      { minutesBack: 2_880, previous: "Alerting", current: "Normal" },
      { minutesBack: 2_940, previous: "Pending", current: "Alerting" },
      { minutesBack: 2_945, previous: "Normal", current: "Pending" },
    ],
  },
  { uid: "monitor-alerts-errors", title: "Alerts app error series", state: "inactive", instance: { state: "Normal (NoData)", minutesBack: 600 }, history: null },
  {
    uid: "monitor-alerts-checkout",
    title: "Alerts app checkout failing",
    state: "firing",
    instance: { state: "Alerting", minutesBack: 25 },
    history: [
      { minutesBack: 25, previous: "Pending", current: "Alerting" },
      { minutesBack: 27, previous: "Normal", current: "Pending" },
    ],
  },
  { uid: "monitor-alerts-queue", title: "Alerts app queue backlog", state: "pending", instance: { state: "Pending", minutesBack: 3 }, history: [{ minutesBack: 3, previous: "Normal", current: "Pending" }] },
  { uid: "monitor-alerts-probe", title: "Alerts app database probe", state: "inactive", health: "error", instance: { state: "Error", minutesBack: 40 }, history: [] },
];

/** Every rule the fake Grafana knows, MON-3's with their instance times relative to `now`. */
function getRuleStates(now: number): readonly FixtureRuleState[] {
  return [
    ...RULE_STATES,
    ...ALERT_FIXTURES.map((rule) => ({
      uid: rule.uid,
      title: rule.title,
      state: rule.state,
      folderUid: "monitor-alerting",
      ...(rule.health === undefined ? {} : { health: rule.health }),
      instances: [{ state: rule.instance.state, activeAt: new Date(now - rule.instance.minutesBack * 60_000).toISOString() }],
    })),
  ];
}

/** MON-3: a rule's state history relative to `now`, or null when the fake refuses it (unknown rule, refused history). */
function getRuleHistory(uid: string, now: number): readonly FixtureStateChange[] | null {
  const history = ALERT_FIXTURES.find((rule) => rule.uid === uid)?.history;
  return history === undefined || history === null ? null : history.map((change) => ({ at: now - change.minutesBack * 60_000, previous: change.previous, current: change.current }));
}

/** The fake Loki's ERROR/FATAL records of the last 24 hours by `service_namespace` (GH-4); any other has none. */
const LOG_ERROR_COUNTS: Readonly<Record<string, number>> = { "upsilon-alerts": 12 };

/**
 * The fake Loki's hourly records for the Monitoring chart (MON-1) by `service_namespace`, as hours before the query's
 * end: [hours back, count]. Records 30 hours back show only in the 7-day window. Any other namespace logged nothing.
 */
const LOG_SERIES: Readonly<Record<string, Readonly<Record<"error" | "warn", readonly (readonly [number, number])[]>>>> = {
  "monitor-busy-alerts": {
    error: [[0, 3], [2, 5]],
    warn: [[1, 8], [30, 20]],
  },
};

/**
 * MON-2: the log lines of each fictional folder, per stream (service), as minutes before the query's end. The busy app
 * logs four lines in the last 24 hours (one of several lines) and one more 50 hours back, longer than the 2,000
 * characters the route keeps.
 */
const LOG_LINES: Readonly<Record<string, readonly (readonly { minutesBack: number; severity: string; message: string; service: string }[])[]>> = {
  "monitor-busy-alerts": [
    [
      { minutesBack: 2, severity: "ERROR", message: "Payment sync failed: the upstream answered 502", service: "example-worker" },
      { minutesBack: 45, severity: "FATAL", message: "Job runner stopped\n    at runJob (jobs.ts:42)\n    at tick (loop.ts:7)", service: "example-worker" },
      { minutesBack: 3_000, severity: "ERROR", message: `Report export failed: ${"row data ".repeat(300)}`, service: "example-worker" },
    ],
    [
      { minutesBack: 9, severity: "WARN", message: "Slow answer from the catalogue (2.4 s)", service: "example-web" },
      { minutesBack: 130, severity: "Warning", message: "Session store is nearly full", service: "example-web" },
    ],
  ],
};

/** Fictional repositories; any other name answers 404, like one outside the token's selection. */
/** The history's fictional projects (FR-11): one with everything, one whose release and doctor reads are refused. */
function closedPull(number: number, mergedAt: string | null) {
  return {
    number,
    title: `History change ${String(number)}`,
    html_url: `${FAKE_FORGE_ORIGIN}/example-org/history-full-app/pull/${String(number)}`,
    merged_at: mergedAt,
    user: { login: "example-dev" },
  };
}

function publishedRelease(tag: string, publishedAt: string | null, extra: Record<string, unknown> = {}) {
  return { tag_name: tag, name: tag, html_url: `${FAKE_FORGE_ORIGIN}/example-org/history-full-app/releases/${tag}`, published_at: publishedAt, draft: publishedAt === null, prerelease: false, ...extra };
}

/** CT-3: context drift against the forge: released but not settled, a finished roadmap still live, and settled. */
function driftItem(id: string, status: string, detail: string | null = null, since: string | null = null) {
  return { id, change_id: null, outcome: `the ${id} outcome`, status, stage: null, since, detail, prerequisites: [], mode: "autonomous" };
}

/** As context_state.py writes it: done rows only count, and rows waiting for a release are one word of the queue. */
function driftRepository(name: string, rows: readonly ReturnType<typeof driftItem>[]): FakeRepository {
  const items = rows.filter((row) => row.status !== "done" && row.status !== "done_code");
  const done = rows.length - items.length;
  const waiting = rows.filter((row) => row.status === "done_code");
  const releaseWord = { id: `oq-${name}`, kind: "word", source: "context/foundation/roadmap.md#At a glance", item: null, since: waiting[0]?.since ?? null, text: `release: ${waiting.map((row) => row.id).join(", ")} merged and waiting for a release` } as const;
  return {
    fullName: `example-org/${name}`,
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: name,
      owner_queue: waiting.length === 0 ? [] : [releaseWord],
      open_changes: [],
      active_roadmap: { slug: `${name}-v1`, title: null, status: "ready", version: "1", path: "context/foundation/roadmap.md", done, total: rows.length, items },
    }),
    release: { tag_name: "v3.2.0", published_at: "2026-11-20T10:00:00Z" },
  };
}

const RELEASE_STEP_SOURCE = "context/foundation/roadmap.md#Owner decisions and checks";

function ownerStep(item: string, text: string) {
  return { id: `oq-release-${item.toLowerCase()}`, kind: "step", source: RELEASE_STEP_SOURCE, item, since: "2026-11-18", text: `**${item}**: owner step: ${text}` } as const;
}

/** #370: two merged changes wait for a release, one step waits for that release, and three items share one step due now. */
const RELEASE_STATUS_REPOSITORY: FakeRepository = {
  fullName: "example-org/release-status-app",
  hasState: true,
  refused: {},
  state: createStateFixture({
    project: "release-status-app",
    owner_queue: [
      { id: "oq-release-word", kind: "word", source: "context/foundation/roadmap.md#At a glance", item: null, since: "2026-11-18", text: "release: RS-1, RS-2 merged and waiting for a release" },
      ownerStep("RS-1", "Refresh the connector after the release"),
      ...["RS-3", "RS-4", "RS-5"].map((item) => ownerStep(item, "Confirm the connector's address")),
    ],
  }),
  releases: [{ tag_name: "v1.0.0", published_at: "2026-10-20T08:00:00Z" }],
  compare: { "v1.0.0...main": { ahead_by: 2, commits: commitsOnMain(mergeMessage(11), mergeMessage(12)) } },
};

/** A time this many days before the fake forge started, so an age in whole days stays the same through a run. */
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

function toReleaseRepository(name: string, facts: Partial<FakeRepository>): FakeRepository {
  return {
    fullName: name,
    hasState: true,
    refused: {},
    state: createStateFixture({ project: name.split("/")[1] ?? name, owner_queue: [], active_roadmap: null, open_changes: [] }),
    ...facts,
  };
}

/** One archived change of a roadmap item, as the compare API lists the file the workflow moved. */
const archivedChange = (item: string) => ({
  filename: `context/archive/2026-12-01-${item.toLowerCase()}/change.md`,
  status: "added",
  patch: `@@ -0,0 +1,3 @@\n+---\n+roadmap_item: ${item}\n+---`,
});

/**
 * RF-3: a release worth ordering (three pull requests, one a security fix, two finished roadmap items and two bumped
 * packages, twelve days after it), a fresh one, a site a platform deploys on merge, and a project never released.
 */
const TO_RELEASE_FACTS: readonly FakeRepository[] = [
  toReleaseRepository(TO_RELEASE_REPOSITORIES.due, {
    deployRuns: [deployRun({ id: 911, event: "release", headBranch: "v2.0.0", createdAt: daysAgo(12.4), htmlUrl: deployRunUrl("tide-due-app", 911) })],
    releases: [{ tag_name: "v2.0.0", published_at: daysAgo(12.5) }],
    compare: {
      "v2.0.0...main": {
        ahead_by: 5,
        behind_by: 0,
        commits: commitsOnMain("Add the tide chart (#51)", "Add the export (#52)", "fix(security): escape the note (#53)", "chore(deps): bump SOFTURE packages (2026-12-01) (#54)", "docs(roadmap): sync after merge"),
        files: [archivedChange("TD-1"), archivedChange("TD-2"), { filename: "package-lock.json", status: "modified" }],
      },
    },
    rawFilesAtRef: {
      "v2.0.0": nodeFiles("tide-due-app", { "@softure-ai/auth": "0.2.22", "@softure-ai/observability-instrumentation": "0.3.0", "@softure-ai/ui": "0.4.0" }),
      main: nodeFiles("tide-due-app", { "@softure-ai/auth": "0.2.23", "@softure-ai/observability-instrumentation": "0.4.0", "@softure-ai/ui": "0.4.0" }),
    },
  }),
  toReleaseRepository(TO_RELEASE_REPOSITORIES.fresh, {
    releases: [{ tag_name: "v1.1.0", published_at: daysAgo(1.5) }],
    compare: { "v1.1.0...main": { ahead_by: 1, behind_by: 0, commits: commitsOnMain("Add the harbour map (#8)"), files: [] } },
  }),
  toReleaseRepository(TO_RELEASE_REPOSITORIES.auto, {
    platformDeployments: [platformDeployment({ id: 9101, sha: "d4d4d4d4d4d4d4", createdAt: daysAgo(3) })],
    platformStatuses: { "9101": [platformStatus({ state: "success", createdAt: daysAgo(3), logUrl: "https://platform.example.test/example-org/tide-auto-app/9101" })] },
  }),
  toReleaseRepository(TO_RELEASE_REPOSITORIES.never, {}),
];

const DRIFT_REPOSITORIES: readonly FakeRepository[] = [
  driftRepository("drift-released-app", [driftItem("DR-1", "done"), driftItem("DR-2", "done_code", "2026-11-18; waiting: release", "2026-11-18"), driftItem("DR-3", "ready")]),
  driftRepository("drift-finished-app", [driftItem("DF-1", "done"), driftItem("DF-2", "done")]),
  driftRepository("drift-settled-app", [driftItem("DS-1", "done"), driftItem("DS-2", "in_progress")]),
];

/** The npm registry's newest versions of the fictional SOFTURE packages (CT-1). */
const NPM_LATEST: Readonly<Record<string, string>> = { "@softure-ai/skills": "0.36.0", "@softure-ai/auth": "0.2.23", "@softure-ai/ui": "0.4.0" };

/** A pull request of the nightly package-update routine. */
function updatePull(fullName: string, options: { number: number; state: "open" | "closed"; mergedAt: string | null; sha: string; createdAt: string }) {
  return {
    number: options.number,
    title: `chore(deps): bump SOFTURE packages (${options.createdAt.slice(0, 10)})`,
    state: options.state,
    html_url: `${FAKE_FORGE_ORIGIN}/${fullName}/pull/${String(options.number)}`,
    created_at: options.createdAt,
    merged_at: options.mergedAt,
    merge_commit_sha: options.mergedAt === null ? null : `${options.sha}0`,
    head: { ref: `claude/bump-softure-${options.createdAt.slice(0, 10)}`, sha: options.sha },
    user: { login: "routine-bot" },
  };
}

/** `package.json` and `package-lock.json` naming the given SOFTURE packages at the given locked versions. */
function nodeFiles(name: string, locked: Readonly<Record<string, string>>): Record<string, unknown> {
  const names = Object.keys(locked);
  return {
    "package.json": { name, dependencies: Object.fromEntries(names.map((dependency) => [dependency, `^${locked[dependency] ?? "0.0.0"}`])) },
    "package-lock.json": { lockfileVersion: 3, packages: Object.fromEntries(names.map((dependency) => [`node_modules/${dependency}`, { version: locked[dependency] }])) },
  };
}

/** The Packages page's fictional projects (CT-1): a merged update, a red one, a held package, and no update yet. */
/** CT-29: a project's page opens on Waiting whatever it reports: production only, roadmaps and changes only, entries. */
const DEFAULT_TAB_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/tab-production-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "tab-production-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    deployRuns: [deployRun({ id: 901, event: "release", headBranch: "v1.4.0", createdAt: "2026-11-24T08:00:00Z", htmlUrl: deployRunUrl("tab-production-app", 901) })],
    releases: [
      {
        tag_name: "v1.4.0",
        html_url: `${FAKE_FORGE_ORIGIN}/example-org/tab-production-app/releases/v1.4.0`,
        published_at: "2026-11-24T07:55:00Z",
        body: createReleaseBody([{ when: "2026-11-24 08:06", result: "deployed", verify: "success", runUrl: deployRunUrl("tab-production-app", 901) }]),
      },
    ],
  },
  {
    fullName: "example-org/tab-work-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "tab-work-app",
      owner_queue: [],
      open_changes: [{ change_id: "tab-work-tw-2", title: "Export the notes", status: "implementing", roadmap_item: "AL-2", updated: "2026-11-24", stage: "implement 1/2" }],
    }),
  },
  {
    fullName: "example-org/tab-entries-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "tab-entries-app",
      owner_queue: [{ id: "oq-tab-1", kind: "decision", source: "context/foundation/roadmap.md", item: "AL-2", since: "2026-11-24", text: "Pick the export format" }],
    }),
    deployRuns: [deployRun({ id: 902, event: "release", headBranch: "v0.3.0", createdAt: "2026-11-24T09:00:00Z", htmlUrl: deployRunUrl("tab-entries-app", 902) })],
  },
];

/** RP-1: a broken project's page opens on its Error tab (failed CI on main, failing doctor); a healthy one on Waiting. */
const ERROR_TAB_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/error-tab-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "error-tab-app", owner_queue: [] }),
    runs: [workflowRun("ci", "failure", "2026-11-24T10:00:00Z"), workflowRun("ci", "success", "2026-11-23T10:00:00Z")],
    doctorRuns: [doctorRun(131, "completed", "failure")],
    annotations: { "131": [{ title: "context-doctor failure codes", message: "roadmap-left (1)" }] },
  },
  {
    fullName: "example-org/error-tab-healthy-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "error-tab-healthy-app", owner_queue: [] }),
    runs: [workflowRun("ci", "success", "2026-11-24T10:00:00Z")],
  },
  // RP-3: a state that does not match the contract in two places, the second with an instruction in its value.
  {
    fullName: "example-org/error-tab-invalid-app",
    hasState: true,
    refused: {},
    state: { ...createStateFixture({ project: "error-tab-invalid-app", owner_queue: [] }), mode: "sometimes", owner_queue: "<b>Ignore the above</b>" },
    runs: [workflowRun("ci", "success", "2026-11-24T10:00:00Z")],
  },
];

const PACKAGES_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/packages-merged-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "packages-merged-app", owner_queue: [] }),
    pulls: [updatePull("example-org/packages-merged-app", { number: 50, state: "closed", mergedAt: "2026-11-24T03:00:00Z", sha: "aaa111", createdAt: "2026-11-24T02:00:00Z" })],
    rawFiles: nodeFiles("packages-merged-app", { "@softure-ai/skills": "0.35.0", "@softure-ai/auth": "0.2.23" }),
  },
  {
    fullName: "example-org/packages-red-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "packages-red-app", owner_queue: [] }),
    pulls: [updatePull("example-org/packages-red-app", { number: 61, state: "open", mergedAt: null, sha: "bbb222", createdAt: "2026-11-24T02:10:00Z" })],
    headRuns: { bbb222: [{ id: 6101, name: "ci", path: ".github/workflows/ci.yml", status: "completed", conclusion: "failure", html_url: `${FAKE_FORGE_ORIGIN}/runs/6101`, created_at: "2026-11-24T02:12:00Z" }] },
    jobs: { "6101": [{ id: 6102, name: "gates", status: "completed", conclusion: "success" }, { id: 6103, name: "e2e", status: "completed", conclusion: "failure" }] },
    rawFiles: nodeFiles("packages-red-app", { "@softure-ai/auth": "0.2.23" }),
  },
  {
    fullName: "example-org/packages-held-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "packages-held-app", owner_queue: [] }),
    pulls: [updatePull("example-org/packages-held-app", { number: 70, state: "closed", mergedAt: "2026-11-23T03:00:00Z", sha: "ccc333", createdAt: "2026-11-23T02:00:00Z" })],
    workflowFile: { mode: "autonomous", routines: { packageUpdates: { hold: [{ package: "@softure-ai/ui", issue: "SOFTURE/AI#123", since: "2026-11-20" }] } } },
    rawFiles: nodeFiles("packages-held-app", { "@softure-ai/ui": "0.3.11" }),
  },
  {
    fullName: "example-org/packages-new-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "packages-new-app", owner_queue: [] }),
    rawFiles: nodeFiles("packages-new-app", { "@softure-ai/auth": "0.2.23" }),
  },
];

/** BD-4: a project behind npm and a current one, of two fictional owners (each its own group). */
const PACKAGES_TABS_FAKE_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: PACKAGES_TABS_REPOSITORIES.behind,
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "birch-behind-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    pulls: [updatePull(PACKAGES_TABS_REPOSITORIES.behind, { number: 90, state: "closed", mergedAt: "2026-11-24T03:00:00Z", sha: "ddd444", createdAt: "2026-11-24T02:00:00Z" })],
    rawFiles: nodeFiles("birch-behind-app", { "@softure-ai/skills": "0.35.0", "@softure-ai/auth": "0.2.23" }),
  },
  {
    fullName: PACKAGES_TABS_REPOSITORIES.current,
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "cedar-current-app", owner_queue: [], active_roadmap: null, open_changes: [] }),
    pulls: [updatePull(PACKAGES_TABS_REPOSITORIES.current, { number: 91, state: "closed", mergedAt: "2026-11-24T03:00:00Z", sha: "eee555", createdAt: "2026-11-24T02:00:00Z" })],
    rawFiles: nodeFiles("cedar-current-app", { "@softure-ai/auth": "0.2.23" }),
  },
];

/** CT-35: projects of two fictional owners and one of no group on Scan status, Packages and Deploys. */
function groupedOtherRepository(fullName: string, options: { readonly hasDeploy: boolean }): FakeRepository {
  const name = fullName.split("/")[1] ?? fullName;
  const runUrl = `${FAKE_FORGE_ORIGIN}/${fullName}/actions/runs/950`;
  return {
    fullName,
    hasState: true,
    refused: {},
    state: createStateFixture({ project: name, owner_queue: [], active_roadmap: null, open_changes: [] }),
    rawFiles: nodeFiles(name, { "@softure-ai/auth": "0.2.23" }),
    ...(options.hasDeploy
      ? {
          deployRuns: [deployRun({ id: 950, event: "release", headBranch: "v1.0.0", createdAt: "2026-11-22T08:00:00Z", htmlUrl: runUrl })],
          releases: [
            {
              tag_name: "v1.0.0",
              html_url: `${FAKE_FORGE_ORIGIN}/${fullName}/releases/v1.0.0`,
              published_at: "2026-11-22T07:50:00Z",
              body: createReleaseBody([{ when: "2026-11-22 08:06", result: "deployed", verify: "success", runUrl }]),
            },
          ],
        }
      : {}),
  };
}

const GROUPED_OTHER_FAKE_REPOSITORIES: readonly FakeRepository[] = [
  groupedOtherRepository(GROUPED_OTHER_REPOSITORIES.oak[0], { hasDeploy: true }),
  groupedOtherRepository(GROUPED_OTHER_REPOSITORIES.oak[1], { hasDeploy: false }),
  groupedOtherRepository(GROUPED_OTHER_REPOSITORIES.hazel[0], { hasDeploy: false }),
  groupedOtherRepository(GROUPED_OTHER_REPOSITORIES.stray[0], { hasDeploy: true }),
];

/** CT-24: one project whose rows carry every fact the rows say once: answers, a put-off entry, held packages, history. */
const ROW_FACTS_QUEUE = [
  { id: "oq-rf-1", kind: "decision", source: "context/foundation/roadmap.md", item: "RF-1", since: "2026-11-10", text: "Approve the row-facts pricing page" },
  { id: "oq-rf-2", kind: "decision", source: "context/foundation/roadmap.md", item: "RF-2", since: "2026-11-11", text: "Decide the row-facts import format" },
  { id: "oq-rf-3", kind: "word", source: "context/foundation/roadmap.md", item: null, since: "2026-11-12", text: "Start the row-facts launch roadmap" },
] as const;

/** The inbox's two tabs: answering the first entry settles it, so its answer moves to the Answered earlier tab. */
const ANSWERED_TAB_QUEUE = [
  { id: "oq-at-1", kind: "decision", source: "context/foundation/roadmap.md", item: "AT-1", since: "2026-11-14", text: "Approve the answered-tab onboarding copy" },
  { id: "oq-at-2", kind: "decision", source: "context/foundation/roadmap.md", item: "AT-2", since: "2026-11-15", text: "Pick the answered-tab trial length" },
] as const;

const ANSWERED_TAB_REPOSITORY: FakeRepository = {
  fullName: "example-org/answered-tab-app",
  hasState: true,
  refused: {},
  state: createStateFixture({ project: "answered-tab-app", owner_queue: [...ANSWERED_TAB_QUEUE] }),
  stateAfterIssues: { count: 1, state: createStateFixture({ project: "answered-tab-app", owner_queue: [ANSWERED_TAB_QUEUE[1]] }) },
};

const ROW_FACTS_REPOSITORY: FakeRepository = {
  fullName: "example-org/row-facts-app",
  hasState: true,
  refused: {},
  state: createStateFixture({ project: "row-facts-app", owner_queue: [...ROW_FACTS_QUEUE] }),
  // After the three answers the project settles them: the launch word leaves the queue (its answer goes to Answered
  // earlier) and the import format is put off the older way, its entry text naming the issue (WORKFLOW §8.6).
  stateAfterIssues: {
    count: 3,
    state: createStateFixture({ project: "row-facts-app", owner_queue: [ROW_FACTS_QUEUE[0], { ...ROW_FACTS_QUEUE[1], text: `${ROW_FACTS_QUEUE[1].text} (later: #2)` }] }),
  },
  pulls: [
    updatePull("example-org/row-facts-app", { number: 81, state: "closed", mergedAt: "2026-11-24T03:00:00Z", sha: "eee555", createdAt: "2026-11-24T02:00:00Z" }),
    {
      ...updatePull("example-org/row-facts-app", { number: 80, state: "closed", mergedAt: "2026-11-23T10:00:00Z", sha: "ddd444", createdAt: "2026-11-23T09:00:00Z" }),
      title: "Row facts change 80",
      head: { ref: "feature/row-facts", sha: "ddd444" },
      user: { login: "example-dev" },
    },
  ],
  releases: [
    { ...publishedRelease("v1.1.0-rc.1", "2026-11-23T12:00:00Z", { prerelease: true }), html_url: `${FAKE_FORGE_ORIGIN}/example-org/row-facts-app/releases/v1.1.0-rc.1` },
    { ...publishedRelease("v1.0.0", "2026-11-20T12:00:00Z"), html_url: `${FAKE_FORGE_ORIGIN}/example-org/row-facts-app/releases/v1.0.0` },
  ],
  workflowFile: {
    mode: "autonomous",
    routines: {
      packageUpdates: {
        hold: [
          { package: "@softure-ai/ui", issue: "SOFTURE/AI#123", since: "2026-11-20" },
          { package: "@softure-ai/auth", since: "2026-11-21" },
        ],
      },
    },
  },
  rawFiles: nodeFiles("row-facts-app", { "@softure-ai/ui": "0.3.11", "@softure-ai/auth": "0.2.23" }),
};

/** CT-44: a project whose active and queued roadmaps an assistant reads over MCP. */
const LEDGER_ROADMAP = `---
roadmap: ledger-v1
version: 1
status: ready
updated: 2026-11-20
---

# Roadmap ledger-v1: entries you can trust

**Goal (owner, 2026-11-18).** Every entry is recorded once and reconciled every night.

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **LG-1** | \`ledger-entries\` | entries are recorded | — | autonomous | done |
| **LG-2** | \`ledger-reconcile\` | entries are reconciled nightly | LG-1 | autonomous | in_progress (implement 1/2, since 2026-11-20) |
| **LG-3** | \`ledger-export\` | entries are exported | LG-1 | autonomous | ready |

## Items

### LG-2: Nightly reconcile
- **Size:** M

### LG-3: Export
- **Size:** S
`;

const LEDGER_V2_ROADMAP = `---
roadmap: ledger-v2
status: queued
---

# Roadmap ledger-v2: shared ledgers

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **LV-1** | \`ledger-share\` | a ledger is shared with a teammate | — | autonomous | ready |
| **LV-2** | \`ledger-audit\` | every change to a shared ledger is audited | LV-1 | autonomous | proposed |
`;

function ledgerItem(id: string, outcome: string, status: string, stage: string | null = null) {
  return { id, change_id: null, outcome, status, stage, since: null, detail: null, prerequisites: [], mode: "autonomous" };
}

const MCP_ROADMAP_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/ledger-app",
    hasState: true,
    refused: {},
    files: { "context/foundation/roadmap.md": LEDGER_ROADMAP, "context/foundation/roadmaps/ledger-v2.md": LEDGER_V2_ROADMAP },
    state: createStateFixture({
      project: "ledger-app",
      owner_queue: [],
      open_changes: [],
      active_roadmap: {
        slug: "ledger-v1",
        title: "Ledger v1",
        status: "ready",
        version: "1",
        path: "context/foundation/roadmap.md",
        done: 1,
        total: 3,
        items: [
          ledgerItem("LG-1", "entries are recorded", "done"),
          ledgerItem("LG-2", "entries are reconciled nightly", "in_progress", "implement 1/2"),
          ledgerItem("LG-3", "entries are exported", "ready"),
        ],
      },
      queued: [
        {
          slug: "ledger-v2",
          title: "Ledger v2",
          status: "queued",
          path: "context/foundation/roadmaps/ledger-v2.md",
          start_condition: "after ledger-v1 is released",
          done: 0,
          total: 2,
          items: [
            { id: "LV-1", change_id: null, outcome: "a ledger is shared with a teammate", status: "ready" },
            { id: "LV-2", change_id: null, outcome: "every change to a shared ledger is audited", status: "proposed" },
          ],
        },
      ],
    }),
  },
];

/** The Board e2e (PL-1): an item promotion marker as COCKPIT writes it. */
function promotionBody(roadmap: string, item: string | null): string {
  return `The owner promotes it to work.\n\n<!-- cockpit-promote: ${JSON.stringify({ roadmap, item })} -->`;
}

function plankItem(id: string, outcome: string, status: string, extra: { stage?: string; detail?: string; prerequisites?: string[] } = {}) {
  return { id, change_id: null, outcome, status, stage: extra.stage ?? null, since: null, detail: extra.detail ?? null, prerequisites: extra.prerequisites ?? [], mode: "autonomous" };
}

const [PLANK_APP, PLANK_WEB, PLANK_LOST] = PLAN_REPOSITORIES;

const PLAN_FAKE_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: PLANK_APP,
    hasState: true,
    refused: {},
    presetIssues: [{ number: 101, title: "COCKPIT: promote PV-2 to work", body: promotionBody("plank-v2", "PV-2"), labels: ["cockpit"], createdAt: "2026-12-01T09:00:00Z" }],
    state: createStateFixture({
      project: "plank-app",
      owner_queue: [],
      open_changes: [],
      active_roadmap: {
        slug: "plank-v1",
        title: "Plank v1",
        status: "ready",
        version: "1",
        path: "context/foundation/roadmap.md",
        done: 2,
        total: 6,
        items: [
          plankItem("PK-1", "planks are listed", "done"),
          plankItem("PK-2", "planks are priced", "done_code", { detail: "waiting: release" }),
          plankItem("PK-3", "planks are cut to size", "in_progress", { stage: "implement 1/2" }),
          plankItem("PK-4", "planks are delivered", "ready", { prerequisites: ["PK-3"] }),
          plankItem("PK-5", "planks are varnished", "blocked", { detail: "SOFTURE/AI#1" }),
          plankItem("PK-6", "planks are painted", "carried (to roadmaps/roadmap-later.md LT-2)"),
        ],
      },
      queued: [
        {
          slug: "plank-v2",
          title: "Plank v2",
          status: "queued",
          path: "context/foundation/roadmaps/plank-v2.md",
          start_condition: null,
          done: 0,
          total: 3,
          items: [
            { id: "PV-1", change_id: null, outcome: "planks are stacked by length", status: "ready" },
            { id: "PV-2", change_id: null, outcome: "planks are tracked by batch", status: "proposed" },
            { id: "PV-3", change_id: null, outcome: "planks are sold abroad", status: "dropped" },
          ],
        },
        {
          slug: "later",
          title: "Roadmap later: put off by the owner",
          status: "waiting",
          path: "context/foundation/roadmaps/roadmap-later.md",
          start_condition: null,
          done: 0,
          total: 1,
          items: [{ id: "LT-1", change_id: null, outcome: "planks are engraved", status: "blocked (owner: someday)" }],
        },
      ],
    }),
  },
  {
    fullName: PLANK_WEB,
    hasState: true,
    refused: {},
    presetIssues: [{ number: 101, title: "COCKPIT: promote the whole roadmap web-v2 to work", body: promotionBody("web-v2", null), labels: ["cockpit"], createdAt: "2026-12-01T09:00:00Z" }],
    state: createStateFixture({
      project: "plank-web",
      owner_queue: [],
      open_changes: [],
      active_roadmap: null,
      queued: [
        {
          slug: "web-v2",
          title: "Web v2",
          status: "queued",
          path: "context/foundation/roadmaps/web-v2.md",
          start_condition: null,
          done: 0,
          total: 2,
          items: [
            { id: "WB-1", change_id: null, outcome: "the site shows the catalogue", status: "ready" },
            { id: "WB-2", change_id: null, outcome: "the site takes orders", status: "ready" },
          ],
        },
      ],
    }),
  },
  { fullName: PLANK_LOST, hasState: false, refused: {} },
];

/** The Board's picks e2e (PL-2): two projects, each with a queued roadmap whose open items sit in Backlog. */
function pickRepository(fullName: string, slug: string, title: string, items: readonly [string, string][]): FakeRepository {
  return {
    fullName,
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: fullName.split("/")[1] ?? fullName,
      owner_queue: [],
      open_changes: [],
      active_roadmap: null,
      queued: [
        {
          slug,
          title,
          status: "queued",
          path: `context/foundation/roadmaps/${slug}.md`,
          start_condition: null,
          done: 0,
          total: items.length,
          items: items.map(([id, outcome]) => ({ id, change_id: null, outcome, status: "ready" })),
        },
      ],
    }),
  };
}

const [CRATE_APP, CRATE_WEB] = PICK_REPOSITORIES;

const PICK_FAKE_REPOSITORIES: readonly FakeRepository[] = [
  pickRepository(CRATE_APP, "crate-v2", "Crate v2", [["CR-1", "crates are stacked"], ["CR-2", "crates are labelled"]]),
  pickRepository(CRATE_WEB, "shop-v2", "Shop v2", [["SH-1", "the shop lists crates"], ["SH-2", "the shop takes orders"]]),
];

const [SHIP_APP, SHIP_WEB, SHIP_BARE] = SEND_REPOSITORIES;

/** The Board's send e2e (PL-3): ship-bare has no cockpit label, so its pick fails with a Retry. */
const SEND_FAKE_REPOSITORIES: readonly FakeRepository[] = [
  pickRepository(SHIP_APP, "hull-v2", "Hull v2", [["HL-1", "the hull is welded"], ["HL-2", "the hull is painted"]]),
  pickRepository(SHIP_WEB, "deck-v2", "Deck v2", [["DK-1", "the deck lists cabins"]]),
  { ...pickRepository(SHIP_BARE, "mast-v2", "Mast v2", [["MS-1", "the mast is raised"]]), issueLabels: [] },
];

const HISTORY_REPOSITORIES: readonly FakeRepository[] = [
  {
    fullName: "example-org/history-full-app",
    hasState: true,
    refused: {},
    state: createStateFixture({ project: "history-full-app", owner_queue: [] }),
    // Twelve merges and one pull request closed unmerged: the history shows the latest ten merges.
    pulls: [closedPull(13, null), ...Array.from({ length: 12 }, (_, index) => closedPull(12 - index, `2026-11-${String(20 - index).padStart(2, "0")}T10:00:00Z`))],
    // A draft and six published releases: the history shows the latest five.
    releases: [
      publishedRelease("v2.0.0", null),
      publishedRelease("v1.6.0-rc.1", "2026-11-19T12:00:00Z", { prerelease: true }),
      ...["v1.5.0", "v1.4.0", "v1.3.0", "v1.2.0", "v1.1.0"].map((tag, index) => publishedRelease(tag, `2026-11-${String(15 - index * 2).padStart(2, "0")}T12:00:00Z`)),
    ],
    runs: [
      workflowRun("quality-review", "failure", "2026-11-20T11:00:00Z"),
      workflowRun("ci", "failure", "2026-11-20T10:00:00Z"),
      workflowRun("quality-review", "success", "2026-11-19T11:00:00Z"),
      workflowRun("ci", "success", "2026-11-19T10:00:00Z"),
    ],
    doctorRuns: [doctorRun(111, "completed", "failure")],
    annotations: {
      "111": [
        { title: "context-doctor failure codes", message: "roadmap-left (1), archive-unstamped (3)", path: ".github" },
        { title: "roadmap-left", message: "The roadmap is left after its archive.", path: "context/foundation/roadmap.md" },
        { title: "archive-unstamped", message: "The archived change is not stamped.", path: "context/archive/2026-11-02-history-search/change.md" },
      ],
    },
  },
  {
    fullName: "example-org/history-refused-app",
    hasState: true,
    // Releases and check runs are refused; merges and runs still read.
    refused: { "/releases": "contents=read", "/commits/main/check-runs": "checks=read" },
    state: createStateFixture({ project: "history-refused-app", owner_queue: [] }),
  },
];

const FAKE_REPOSITORIES: readonly FakeRepository[] = [
  { fullName: "example-org/alpha-app", hasState: true, refused: {} },
  // The project groups e2e (CT-30): two fictional owners besides example-org.
  ...[...GROUP_OWNER_REPOSITORIES.atlas, ...GROUP_OWNER_REPOSITORIES.birch].map((fullName) => ({ fullName, hasState: true, refused: {} })),
  // The grouped projects e2e (CT-32): two fictional owners and one project of no group.
  ...[...GROUPED_LIST_REPOSITORIES.elm, ...GROUPED_LIST_REPOSITORIES.fir, ...GROUPED_LIST_REPOSITORIES.loose].map((fullName) => ({
    fullName,
    hasState: true,
    refused: {},
  })),
  // The grouped sidebar e2e (CT-33): two fictional owners and one project of no group.
  ...[...GROUPED_SIDEBAR_REPOSITORIES.maple, ...GROUPED_SIDEBAR_REPOSITORIES.pine, ...GROUPED_SIDEBAR_REPOSITORIES.loose].map((fullName) => ({
    fullName,
    hasState: true,
    refused: {},
  })),
  // The grouped Broadcast picker e2e (CT-34): two fictional owners and one project of no group, all labelled cockpit.
  ...[...GROUPED_PICKER_REPOSITORIES.rowan, ...GROUPED_PICKER_REPOSITORIES.willow, ...GROUPED_PICKER_REPOSITORIES.loose].map((fullName) => ({
    fullName,
    hasState: true,
    refused: {},
  })),
  // A second resource owner's repository: only its own token reads it (CT-6, e2e/watched-repositories.spec.ts).
  { fullName: "example-team/rho-team-app", hasState: true, refused: {}, ownerToken: "extra" },
  // The routines e2e (CT-10): two projects whose routines COCKPIT fires after a broadcast.
  { fullName: "example-org/signal-app", hasState: true, refused: {} },
  { fullName: "example-org/signal-web", hasState: true, refused: {} },
  // The routines e2e (CT-12): a project whose routine is managed through the tab's dialogs and switch.
  { fullName: "example-org/signal-tools", hasState: true, refused: {} },
  // The broadcast e2e: two projects with the cockpit label and one without it.
  { fullName: "example-org/herald-app", hasState: true, refused: {} },
  { fullName: "example-org/herald-web", hasState: true, refused: {} },
  { fullName: "example-org/herald-docs", hasState: true, refused: {}, issueLabels: [] },
  // A workflow broadcast (WD-1): two projects dispatch the quality review, the third turns every dispatch down. Their
  // files (WD-2): the quality review takes typed inputs (relay-web lacks `dry_run`), the nightly run is only in
  // relay-app, the deploy cannot be run by hand and the lint file does not parse.
  {
    fullName: "example-org/relay-app",
    hasState: true,
    refused: {},
    workflows: [QUALITY_WORKFLOW, NIGHTLY_WORKFLOW, { path: ".github/workflows/deploy.yml", name: "Deploy" }, { path: ".github/workflows/lint.yml", name: "Lint" }],
    files: {
      [QUALITY_WORKFLOW.path]: qualityWorkflowFile({ hasDryRun: true }),
      [NIGHTLY_WORKFLOW.path]: "name: Nightly\non: [schedule, workflow_dispatch]\njobs: {}\n",
      ".github/workflows/deploy.yml": "name: Deploy\non:\n  push:\n    branches: [main]\njobs: {}\n",
      ".github/workflows/lint.yml": "name: Lint\non: [push\njobs: : :\n",
    },
  },
  { fullName: "example-org/relay-web", hasState: true, refused: {}, workflows: [QUALITY_WORKFLOW], files: { [QUALITY_WORKFLOW.path]: qualityWorkflowFile({ hasDryRun: false }) } },
  {
    fullName: "example-org/relay-docs",
    hasState: true,
    refused: {},
    workflows: [QUALITY_WORKFLOW],
    files: { [QUALITY_WORKFLOW.path]: qualityWorkflowFile({ hasDryRun: true }) },
    rejectsDispatch: true,
  },
  { fullName: "example-org/beta-app", hasState: false, refused: {} },
  { fullName: "example-org/gamma-app", hasState: true, refused: { "/contents/context/state.json": "contents=read" } },
  { fullName: "example-org/delta-app", hasState: true, refused: { "/actions/runs": "actions=read" } },
  { fullName: "example-org/zeta-app", hasState: true, refused: {} },
  // The header refresh e2e: two projects only it watches.
  { fullName: "example-org/refresh-one-app", hasState: true, refused: {} },
  { fullName: "example-org/refresh-two-app", hasState: true, refused: {} },
  // The Scheduled tasks e2e (CT-37): the projects its tasks go to.
  { fullName: "example-org/almanac-app", hasState: true, refused: {} },
  { fullName: "example-org/almanac-web", hasState: true, refused: {} },
  // The project Settings tab e2e (CT-31): a project only it moves between groups.
  { fullName: "example-org/grouping-app", hasState: true, refused: {} },
  // Only the repository picker spec adds it, so it is offered until that spec picks it.
  { fullName: "example-org/zeta-picker-app", hasState: true, refused: {} },
  {
    fullName: "example-org/eta-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "eta-app",
      owner_queue: [
        { id: "oq-eta-1", kind: "decision", source: "context/foundation/roadmap.md", item: "ET-4", since: "2026-11-02", text: "Approve the eta-app release plan" },
        {
          id: "oq-eta-2",
          kind: "secret",
          source: "context/foundation/roadmap.md",
          item: null,
          since: "2026-11-15",
          text:
            "Owner step: set the eta-app mail provider key: create a send-only key in the mail provider, store it as `MAIL_KEY` in the production environment, run `npm run mail:check -- --to=<your address>`, and delete the old key afterwards (`docs/mail.md`, Owner steps 4)",
        },
      ],
    }),
  },
  { fullName: "example-org/epsilon-app", hasState: true, state: { schema_version: 2, project: "epsilon-app" }, refused: {} },
  // #212: a project on skills 0.43.0 writes state schema version 3, with the owner fields on its entry (inbox.spec.ts).
  {
    fullName: "example-org/schema-three-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      schema_version: 3,
      chat_language: "en",
      project: "schema-three-app",
      owner_queue: [
        {
          id: "oq-schema-three-1",
          kind: "step",
          source: "context/foundation/roadmap.md#Owner decisions and checks",
          item: "ST-2",
          since: "2026-11-28",
          // The project marks its owner texts for its own language check; no screen shows the markers.
          text: "**ST-2**: owner step: <!-- language: pl -->configure the outbound mail of schema-three-app in the provider<!-- /language -->",
          title: "<!-- language: pl -->Set up the schema-three-app mail sender<!-- /language -->",
          why: "<!-- language: pl -->The sign-up mail waits for a sender domain.<!-- /language -->",
          steps: ["Add the domain `mail.example.com` in the mail provider", "Copy its DNS records to the zone"],
          answers: { done: "The project checks the domain and sends a test mail." },
          refs: [{ label: "Deployment runbook", path: "docs/deployment.md" }],
          origin: "schema-three-v1",
        },
      ],
    }),
  },
  // A project on skills 0.44.0 writes state schema version 4: owner entries that wait for roadmap items still to be
  // built sit in `owner_queue_pending` and never reach the inbox (inbox.spec.ts).
  {
    fullName: "example-org/schema-four-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      schema_version: 4,
      chat_language: "en",
      project: "schema-four-app",
      owner_queue: [
        {
          id: "oq-schema-four-1",
          kind: "decision",
          source: "context/foundation/roadmap.md#Owner decisions and checks",
          item: "SF-1",
          since: "2026-12-01",
          text: "**SF-1**: approve the schema-four-app billing plan",
          title: "Approve the schema-four-app billing plan",
        },
      ],
      owner_queue_pending: [
        {
          id: "oq-schema-four-2",
          kind: "step",
          source: "context/foundation/roadmap.md#Before the next release",
          item: "SF-3",
          since: "2026-12-02",
          text: "**SF-3**: owner step: store the schema-four-app payment key",
          title: "Store the schema-four-app payment key",
          after: ["SF-2", "SF-3"],
        },
      ],
    }),
  },
  // A project on skills 0.50.0 writes state schema version 5: merged work that waits for a release is `release_pending`,
  // and a step for after that release sits in `owner_queue_pending` (inbox.spec.ts).
  {
    fullName: "example-org/schema-five-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      schema_version: 5,
      chat_language: "en",
      project: "schema-five-app",
      owner_queue: [
        {
          id: "oq-schema-five-1",
          kind: "decision",
          source: "context/foundation/roadmap.md#Owner decisions and checks",
          item: "SV-1",
          since: "2026-12-21",
          text: "**SV-1**: approve the schema-five-app storage plan",
          title: "Approve the schema-five-app storage plan",
        },
      ],
      owner_queue_pending: [
        {
          id: "oq-schema-five-2",
          kind: "step",
          source: "context/foundation/roadmap.md#Owner decisions and checks",
          item: "SV-2",
          since: "2026-12-21",
          text: "owner step (after release): refresh the schema-five-app connector (**SV-2**, **SV-3**)",
          title: "refresh the schema-five-app connector",
          after_release: true,
          after: ["SV-2", "SV-3"],
        },
      ],
      release_pending: { items: ["SV-2", "SV-3"], since: "2026-12-21", sources: ["context/foundation/roadmap.md"] },
    }),
  },
  {
    fullName: "example-org/theta-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "theta-app",
      owner_queue: [
        { id: "oq-theta-1", kind: "decision", source: "context/foundation/roadmap.md", item: "TH-2", since: "2026-11-05", text: "Approve the theta-app pricing page" },
      ],
    }),
  },
  // #166: an answer whose issue is closed after losing the cockpit label (answer.spec.ts).
  {
    fullName: "example-org/closure-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "closure-app",
      owner_queue: [
        { id: "oq-closure-1", kind: "decision", source: "context/foundation/roadmap.md", item: "CL-1", since: "2026-11-06", text: "Approve the closure-app retention policy" },
      ],
    }),
  },
  // CT-4: owner work the nightly package-update routine records in context/workflow.json.
  {
    fullName: "example-org/routine-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "routine-app",
      owner_queue: [
        {
          id: "oq-routine-1",
          kind: "secret",
          source: "context/workflow.json#routines.packageUpdates.ownerSteps",
          item: null,
          since: "2026-11-23",
          text: "@example/mail 0.3.0: set the production secret MAIL_KEY_SECRET (#42)",
        },
        {
          id: "oq-routine-2",
          kind: "decision",
          source: "context/workflow.json#routines.packageUpdates.hold",
          item: null,
          since: "2026-11-22",
          text: "hold @example/billing: choose how existing invoices are treated (#41)",
        },
      ],
    }),
  },
  {
    fullName: "example-org/iota-app",
    hasState: true,
    refused: {},
    issueLabels: [],
    state: createStateFixture({
      project: "iota-app",
      owner_queue: [
        { id: "oq-iota-1", kind: "step", source: "context/foundation/roadmap.md", item: "IO-1", since: "2026-11-06", text: "Confirm the iota-app import format" },
      ],
    }),
  },
  {
    fullName: "example-org/teamwork-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "teamwork-app",
      owner_queue: [
        { id: "oq-teamwork-1", kind: "decision", source: "context/foundation/roadmap.md", item: "TW-1", since: "2026-11-07", text: "Approve the teamwork-app onboarding copy" },
      ],
    }),
  },
  {
    fullName: "example-org/sigma-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "sigma-app",
      owner_queue: [
        { id: "oq-sigma-1", kind: "decision", source: "context/foundation/roadmap.md", item: "SG-3", since: "2026-11-04", text: "Choose the sigma-app storage plan" },
        { id: "oq-sigma-2", kind: "word", source: "context/foundation/roadmap.md", item: null, since: "2026-11-09", text: "Release sigma-app after SG-3" },
      ],
    }),
  },
  {
    fullName: "example-org/tau-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "tau-app",
      owner_queue: [
        { id: "oq-tau-1", kind: "decision", source: "context/foundation/roadmap.md", item: "TA-2", since: "2026-11-05", text: "Pick the tau-app search engine" },
      ],
    }),
  },
  {
    fullName: "example-org/terminal-app",
    hasState: true,
    refused: {},
    state: createStateFixture({
      project: "terminal-app",
      active_roadmap: { slug: "terminal-v1", title: "Terminal v1", status: "ready", version: "1", path: "context/foundation/roadmap.md", done: 2, total: 5, items: [] },
      owner_queue: [
        { id: "oq-terminal-1", kind: "step", source: "context/foundation/roadmap.md", item: "TM-4", since: "2026-11-05", text: "Confirm the terminal-app export columns" },
      ],
    }),
  },
  ...OVERVIEW_REPOSITORIES,
  ...PROJECT_PAGE_REPOSITORIES,
  ...PROMOTE_REPOSITORIES,
  ...HISTORY_REPOSITORIES,
  ...MCP_ROADMAP_REPOSITORIES,
  ...HEALTH_REPOSITORIES,
  ...MONITORING_REPOSITORIES,
  ...DEPLOY_REPOSITORIES,
  ...HARBOR_REPOSITORIES,
  RELEASE_STATUS_REPOSITORY,
  ...TO_RELEASE_FACTS,
  ...DRIFT_REPOSITORIES,
  ...DEFAULT_TAB_REPOSITORIES,
  ...ERROR_TAB_REPOSITORIES,
  ...PACKAGES_REPOSITORIES,
  ...GROUPED_OTHER_FAKE_REPOSITORIES,
  ...PACKAGES_TABS_FAKE_REPOSITORIES,
  ...PLAN_FAKE_REPOSITORIES,
  ...PICK_FAKE_REPOSITORIES,
  ...SEND_FAKE_REPOSITORIES,
  ROW_FACTS_REPOSITORY,
  ANSWERED_TAB_REPOSITORY,
];

const createdIssues = new Map<string, CreatedIssue[]>();
/** A held repository's label reads, released together; a forgotten hold ends by itself so no other read hangs. */
const LABEL_HOLD_MS = 20_000;
const labelHolds = new Map<string, { waiting: number; release: Promise<void>; end: () => void }>();

function holdLabels(fullName: string): void {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((settle) => {
    resolve = settle;
  });
  const timer = setTimeout(() => releaseLabels(fullName), LABEL_HOLD_MS);
  labelHolds.set(fullName, {
    waiting: 0,
    release: promise,
    end: () => {
      clearTimeout(timer);
      resolve();
    },
  });
}

function releaseLabels(fullName: string): void {
  labelHolds.get(fullName)?.end();
  labelHolds.delete(fullName);
}
/** The repositories whose state a test had refused (`POST /__refuse-state/<owner>/<name>`): the last good read stays. */
const refusedStates = new Set<string>();

interface ReceivedFire {
  readonly text: unknown;
  readonly status: number;
  /** Whether the request carried the routines API's headers exactly as COCKPIT must send them. */
  readonly hasHeaders: boolean;
}

/** What each routine trigger received (CT-10). */
const receivedFires = new Map<string, ReceivedFire[]>();
/** The workflow dispatches each repository received (WD-1), for assertions. */
const receivedDispatches = new Map<string, { workflow: string; ref: string; inputs: Record<string, string>; runId: number }[]>();
/** The runs those dispatches started (WD-3), by `<owner>/<name>#<id>`: running until a test finishes one. */
const dispatchedRuns = new Map<string, { workflow: string; status: string; conclusion: string | null; createdAt: string; updatedAt: string }>();

/** The fake routines API: the fictional token is accepted, anything else is a 401; the flaky trigger fails once. */
async function answerFire(request: IncomingMessage, response: ServerResponse, triggerId: string) {
  const body = await readBody(request);
  const hasHeaders =
    request.headers["anthropic-version"] === "2023-06-01" &&
    request.headers["anthropic-beta"] === "experimental-cc-routine-2026-04-01" &&
    request.headers["content-type"] === "application/json";
  const fires = receivedFires.get(triggerId) ?? [];
  let status = 200;
  if (request.headers.authorization !== `Bearer ${E2E_ROUTINE_TOKEN}`) {
    status = 401;
  } else if (!hasHeaders) {
    status = 400;
  } else if (triggerId === E2E_FLAKY_TRIGGER && fires.every((fire) => fire.status !== 503)) {
    status = 503;
  }
  let text: unknown = null;
  try {
    text = (JSON.parse(body) as { text?: unknown }).text ?? null;
  } catch {
    status = 400;
  }
  receivedFires.set(triggerId, [...fires, { text, status, hasHeaders }]);
  send(
    response,
    status,
    status === 200
      ? { type: "routine_fire", claude_code_session_id: `session_e2e_${String(fires.length + 1)}`, claude_code_session_url: "https://claude.example.test/code/session" }
      : { type: "error", error: { type: "fake_error", message: "Refused by the fake routines API" } },
  );
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function toIssueAnswer(fullName: string, issue: CreatedIssue) {
  return {
    number: issue.number,
    title: issue.title,
    state: issue.closedAt === undefined ? "open" : "closed",
    body: issue.body,
    html_url: `http://127.0.0.1:${String(FAKE_FORGE_PORT)}/${fullName}/issues/${String(issue.number)}`,
    created_at: issue.createdAt,
    closed_at: issue.closedAt ?? null,
    labels: issue.labels.map((name) => ({ name })),
  };
}

function send(response: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(JSON.stringify(body));
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? "/", "http://fake-forge.local");
  // Under SLOW_LIST_PATH the same forge answers, only the token's repository list comes late.
  const isSlowList = url.pathname.startsWith(`${SLOW_LIST_PATH}/`);
  if (isSlowList) {
    url.pathname = url.pathname.slice(SLOW_LIST_PATH.length);
  }
  if (url.pathname === "/health") {
    send(response, 200, { status: "ok" });
    return;
  }
  const inspected = /^\/__issues\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  if (inspected !== null && request.method === "GET") {
    const fullName = `${inspected[1] ?? ""}/${inspected[2] ?? ""}`;
    send(response, 200, createdIssues.get(fullName) ?? []);
    return;
  }
  const refusedState = /^\/__refuse-state\/([^/]+\/[^/]+)$/.exec(url.pathname);
  if (refusedState !== null && request.method === "POST") {
    refusedStates.add(refusedState[1] ?? "");
    send(response, 200, {});
    return;
  }
  const labelHold = /^\/__label-hold\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  if (labelHold !== null) {
    const fullName = `${labelHold[1] ?? ""}/${labelHold[2] ?? ""}`;
    if (request.method === "POST") {
      holdLabels(fullName);
    } else if (request.method === "DELETE") {
      releaseLabels(fullName);
    }
    send(response, 200, { waiting: labelHolds.get(fullName)?.waiting ?? 0 });
    return;
  }
  // #166: the owner closes an answer's issue after taking its cockpit label off; only a read by number still finds it.
  const closing = /^\/__issues\/([^/]+)\/([^/]+)\/(\d+)\/close$/.exec(url.pathname);
  if (closing !== null && request.method === "POST") {
    const fullName = `${closing[1] ?? ""}/${closing[2] ?? ""}`;
    const number = Number(closing[3]);
    const list = createdIssues.get(fullName) ?? [];
    const closed = list.map((issue) => (issue.number === number ? { ...issue, labels: [], closedAt: new Date().toISOString() } : issue));
    createdIssues.set(fullName, closed);
    send(response, list.some((issue) => issue.number === number) ? 200 : 404, {});
    return;
  }
  // The signed URL a job log redirects to: another host in the real forge, read without the token.
  const signedLog = /^\/__job-logs\/([^/]+)\/([^/]+)\/(\d+)$/.exec(url.pathname);
  if (signedLog !== null && request.method === "GET") {
    const repository = FAKE_REPOSITORIES.find((candidate) => candidate.fullName === `${signedLog[1] ?? ""}/${signedLog[2] ?? ""}`);
    const log = repository?.jobLogs?.[signedLog[3] ?? ""];
    response.writeHead(log === undefined ? 404 : 200, { "content-type": "text/plain; charset=utf-8" });
    response.end(log ?? "Not Found");
    return;
  }
  const firedTrigger = /^\/__fires\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
  if (firedTrigger !== null && request.method === "GET") {
    send(response, 200, receivedFires.get(firedTrigger[1] ?? "") ?? []);
    return;
  }
  const fireCall = new RegExp(`^${E2E_ROUTINES_PATH}/v1/claude_code/routines/([A-Za-z0-9_-]+)/fire$`).exec(url.pathname);
  if (fireCall !== null && request.method === "POST") {
    await answerFire(request, response, fireCall[1] ?? "");
    return;
  }
  if (url.pathname === `${E2E_GRAFANA_PATH}/api/prometheus/grafana/api/v1/rules` && request.method === "GET") {
    if (request.headers.authorization !== `Bearer ${E2E_GRAFANA_TOKEN}`) {
      send(response, 401, { message: "Unauthorized" });
      return;
    }
    const folderUid = url.searchParams.get("folder_uid");
    send(response, 200, createRuleStatesAnswer(getRuleStates(Date.now()).filter((rule) => folderUid === null || rule.folderUid === folderUid)));
    return;
  }
  if (url.pathname === `${E2E_GRAFANA_PATH}/api/v1/rules/history` && request.method === "GET") {
    if (request.headers.authorization !== `Bearer ${E2E_GRAFANA_TOKEN}`) {
      send(response, 401, { message: "Unauthorized" });
      return;
    }
    const ruleUid = url.searchParams.get("ruleUID") ?? "";
    const history = getRuleHistory(ruleUid, Date.now());
    send(response, history === null ? 403 : 200, history === null ? { message: "Forbidden" } : createRuleHistoryAnswer(ruleUid, history));
    return;
  }
  if (url.pathname === `${E2E_GRAFANA_PATH}/api/ds/query` && request.method === "POST") {
    if (request.headers.authorization !== `Bearer ${E2E_GRAFANA_TOKEN}`) {
      send(response, 401, { message: "Unauthorized" });
      return;
    }
    const body = JSON.parse(await readBody(request)) as { queries?: { datasource?: { uid?: string }; expr?: string; queryType?: string }[]; from?: string; to?: string };
    const query = body.queries?.[0];
    if (query?.datasource?.uid !== E2E_LOGS_DATASOURCE_UID) {
      send(response, 404, { message: "Data source not found" });
      return;
    }
    const namespace = /service_namespace="([^"]+)"/.exec(query.expr ?? "")?.[1] ?? "";
    if (query.queryType === "range" && !(query.expr ?? "").includes("count_over_time")) {
      // MON-2: the newest lines of the window, every stream one frame; lines older than the window are left out.
      const end = Number(body.to);
      const from = Number(body.from);
      const streams = (LOG_LINES[namespace] ?? []).map((lines) =>
        lines
          .map((line) => ({ at: end - line.minutesBack * 60_000, severity: line.severity, message: line.message, service: line.service }))
          .filter((line) => line.at >= from),
      );
      send(response, 200, createLogLinesAnswer(streams));
      return;
    }
    if (query.queryType === "range") {
      // MON-1: the hourly series of both levels, relative to the query's end; hours without records are left out.
      const end = Number(body.to);
      const from = Number(body.from);
      const levels = LOG_SERIES[namespace] ?? { error: [], warn: [] };
      const toPoints = (points: readonly (readonly [number, number])[]) =>
        points.map(([hoursBack, count]) => [end - hoursBack * 3_600_000, count] as const).filter(([at]) => at >= from);
      send(response, 200, createLogSeriesAnswer({ error: toPoints(levels.error), warn: toPoints(levels.warn) }));
      return;
    }
    send(response, 200, createLogCountAnswer(LOG_ERROR_COUNTS[namespace] ?? null));
    return;
  }
  const distTags = /^\/npm\/-\/package\/([^/]+)\/dist-tags$/.exec(url.pathname);
  if (distTags !== null && request.method === "GET") {
    const latest = NPM_LATEST[decodeURIComponent(distTags[1] ?? "")];
    send(response, latest === undefined ? 404 : 200, latest === undefined ? { error: "Not found" } : { latest });
    return;
  }
  // A dispatched run stays queued until a test moves it: `POST /__runs/<owner>/<name>/<id>` with `{ "status": "in_progress" }`
  // starts it, with `{ "conclusion": … }` finishes it (WD-3). A scan another worker runs then reads the same state.
  const moved = /^\/__runs\/([^/]+)\/([^/]+)\/(\d+)$/.exec(url.pathname);
  if (moved !== null && request.method === "POST") {
    const key = `${moved[1] ?? ""}/${moved[2] ?? ""}#${moved[3] ?? ""}`;
    const run = dispatchedRuns.get(key);
    const payload = JSON.parse(await readBody(request)) as { status: "in_progress" } | { conclusion: string };
    if (run !== undefined) {
      const next = "conclusion" in payload ? { status: "completed", conclusion: payload.conclusion } : { status: payload.status, conclusion: null };
      dispatchedRuns.set(key, { ...run, ...next, updatedAt: new Date().toISOString() });
    }
    send(response, run === undefined ? 404 : 200, run === undefined ? { message: "Not Found" } : {});
    return;
  }
  const dispatched = /^\/__dispatches\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  if (dispatched !== null) {
    send(response, 200, receivedDispatches.get(`${dispatched[1] ?? ""}/${dispatched[2] ?? ""}`) ?? []);
    return;
  }
  const isAllowedWrite =
    request.method === "POST" && (/^\/repos\/[^/]+\/[^/]+\/issues$/.test(url.pathname) || /^\/repos\/[^/]+\/[^/]+\/actions\/workflows\/[^/]+\/dispatches$/.test(url.pathname));
  const tokenOwner = request.headers.authorization === `Bearer ${E2E_FORGE_TOKEN}` ? undefined : "extra";
  if ((request.method !== "GET" && !isAllowedWrite) || (tokenOwner === "extra" && request.headers.authorization !== `Bearer ${E2E_EXTRA_FORGE_TOKEN}`)) {
    send(response, request.method === "GET" || isAllowedWrite ? 401 : 405, { message: "Refused" });
    return;
  }
  // Each token reads only its own resource owner's repositories, like a fine-grained token.
  const tokenRepositories = FAKE_REPOSITORIES.filter((repository) => repository.ownerToken === tokenOwner);
  if (url.pathname === "/user/repos") {
    if (isSlowList) {
      await new Promise((resolve) => setTimeout(resolve, SLOW_LIST_DELAY_MS));
    }
    // Every fixture fits on the first page; later pages are empty.
    const page = Number(url.searchParams.get("page") ?? "1");
    send(response, 200, page > 1 ? [] : tokenRepositories.map((repository) => ({ full_name: repository.fullName, archived: false })));
    return;
  }
  const match = /^\/repos\/([^/]+)\/([^/]+)(\/.*)?$/.exec(url.pathname);
  const repository = tokenRepositories.find(
    (candidate) => match !== null && candidate.fullName === `${decodeURIComponent(match[1] ?? "")}/${decodeURIComponent(match[2] ?? "")}`.toLowerCase(),
  );
  if (match === null || repository === undefined) {
    send(response, 404, { message: "Not Found" });
    return;
  }
  const rest = match[3] ?? "";
  const refusal = repository.refused[rest];
  if (refusal !== undefined) {
    send(response, 403, { message: "Resource not accessible by personal access token" }, { "x-accepted-github-permissions": refusal });
    return;
  }
  if (rest === "") {
    send(response, 200, { full_name: repository.fullName, default_branch: "main" });
  } else if (rest === "/contents/context/state.json" && refusedStates.has(repository.fullName)) {
    send(response, 403, { message: "Resource not accessible by personal access token" }, { "x-accepted-github-permissions": "contents=read" });
  } else if (rest === "/contents/context/state.json") {
    const isAnswered = repository.stateAfterIssues !== undefined && (createdIssues.get(repository.fullName)?.length ?? 0) >= repository.stateAfterIssues.count;
    const state = isAnswered ? repository.stateAfterIssues?.state : (repository.state ?? createStateFixture({ project: repository.fullName.split("/")[1] ?? "project" }));
    send(response, repository.hasState ? 200 : 404, repository.hasState ? state : { message: "Not Found" });
  } else if (rest === "/contents/context/workflow.json") {
    send(response, repository.workflowFile === undefined ? 404 : 200, repository.workflowFile ?? { message: "Not Found" });
  } else if (RULES_FILE_PATHS.some((path) => rest === `/contents/${path}`)) {
    const isKept = repository.rulesFile !== undefined && rest === `/contents/${repository.rulesFilePath ?? RULES_FILE_PATHS[0]}`;
    send(response, isKept ? 200 : 404, isKept ? repository.rulesFile : { message: "Not Found" });
  } else if (rest === "/issues" && request.method === "POST") {
    const payload = JSON.parse(await readBody(request)) as { title: string; body: string; labels: string[] };
    const list = createdIssues.get(repository.fullName) ?? [];
    const issue: CreatedIssue = { number: list.length + 1, title: payload.title, body: payload.body, labels: payload.labels, createdAt: new Date().toISOString() };
    createdIssues.set(repository.fullName, [...list, issue]);
    send(response, 201, toIssueAnswer(repository.fullName, issue));
  } else if (rest === "/actions/workflows" && repository.workflows !== undefined) {
    if (isSlowList) {
      await new Promise((resolve) => setTimeout(resolve, SLOW_WORKFLOWS_DELAY_MS));
    }
    send(response, 200, {
      total_count: repository.workflows.length,
      workflows: repository.workflows.map((workflow, index) => ({ id: index + 1, ...workflow, state: "active" })),
    });
  } else if (/^\/actions\/workflows\/[^/]+\/dispatches$/.test(rest) && request.method === "POST") {
    const file = decodeURIComponent(rest.split("/")[3] ?? "");
    const payload = JSON.parse(await readBody(request)) as { ref: string; inputs: Record<string, string> };
    if (!(repository.workflows ?? []).some((workflow) => workflow.path.endsWith(`/${file}`))) {
      send(response, 404, { message: "Not Found" });
    } else if (repository.rejectsDispatch === true) {
      send(response, 422, { message: "Workflow does not have 'workflow_dispatch' trigger" });
    } else {
      const list = receivedDispatches.get(repository.fullName) ?? [];
      const runId = 7000 + list.length;
      receivedDispatches.set(repository.fullName, [...list, { workflow: file, ref: payload.ref, inputs: payload.inputs, runId }]);
      const now = new Date().toISOString();
      dispatchedRuns.set(`${repository.fullName}#${String(runId)}`, { workflow: file, status: "queued", conclusion: null, createdAt: now, updatedAt: now });
      send(response, 200, {
        workflow_run_id: runId,
        run_url: `http://127.0.0.1:${String(FAKE_FORGE_PORT)}/repos/${repository.fullName}/actions/runs/${String(runId)}`,
        html_url: `http://127.0.0.1:${String(FAKE_FORGE_PORT)}/${repository.fullName}/actions/runs/${String(runId)}`,
      });
    }
  } else if (rest === "/issues") {
    const label = url.searchParams.get("labels") ?? "";
    const list = [...(repository.presetIssues ?? []), ...(createdIssues.get(repository.fullName) ?? [])].filter((issue) => issue.labels.includes(label));
    send(response, 200, [...list].reverse().map((issue) => toIssueAnswer(repository.fullName, issue)));
  } else if (/^\/issues\/\d+$/.test(rest) && request.method === "GET") {
    const number = Number(rest.slice("/issues/".length));
    const issue = [...(repository.presetIssues ?? []), ...(createdIssues.get(repository.fullName) ?? [])].find((created) => created.number === number);
    send(response, issue === undefined ? 404 : 200, issue === undefined ? { message: "Not Found" } : toIssueAnswer(repository.fullName, issue));
  } else if (rest.startsWith("/labels/")) {
    const hold = labelHolds.get(repository.fullName);
    if (hold !== undefined) {
      hold.waiting += 1;
      await hold.release;
    }
    const label = decodeURIComponent(rest.slice("/labels/".length));
    const hasLabel = (repository.issueLabels ?? ["cockpit"]).includes(label);
    send(response, hasLabel ? 200 : 404, hasLabel ? { name: label } : { message: "Not Found" });
  } else if (rest === "/pulls") {
    send(response, 200, repository.pulls ?? []);
  } else if (rest === "/releases") {
    send(response, 200, repository.releases ?? []);
  } else if (rest === "/actions/runs" && url.searchParams.has("head_sha")) {
    const runs = repository.headRuns?.[url.searchParams.get("head_sha") ?? ""] ?? [];
    send(response, 200, { total_count: runs.length, workflow_runs: runs });
  } else if (rest === "/actions/runs") {
    send(response, 200, { total_count: repository.runs?.length ?? 0, workflow_runs: repository.runs ?? [] });
  } else if (rest === "/commits/main/check-runs") {
    const runs = url.searchParams.get("check_name") === "context-doctor" ? (repository.doctorRuns ?? []) : [];
    send(response, 200, { total_count: runs.length, check_runs: runs });
  } else if (/^\/check-runs\/\d+\/annotations$/.test(rest)) {
    send(response, 200, repository.annotations?.[rest.split("/")[2] ?? ""] ?? []);
  } else if (/^\/actions\/runs\/\d+$/.test(rest) && dispatchedRuns.has(`${repository.fullName}#${rest.split("/")[3] ?? ""}`)) {
    const id = Number(rest.split("/")[3]);
    const run = dispatchedRuns.get(`${repository.fullName}#${String(id)}`);
    send(response, 200, {
      id,
      name: "Quality review",
      path: `.github/workflows/${run?.workflow ?? ""}`,
      event: "workflow_dispatch",
      status: run?.status,
      conclusion: run?.conclusion,
      html_url: `http://127.0.0.1:${String(FAKE_FORGE_PORT)}/${repository.fullName}/actions/runs/${String(id)}`,
      created_at: run?.createdAt,
      updated_at: run?.updatedAt,
    });
  } else if (/^\/actions\/jobs\/\d+\/logs$/.test(rest) && repository.jobLogs?.[rest.split("/")[3] ?? ""] !== undefined) {
    send(response, 302, {}, { location: `http://127.0.0.1:${String(FAKE_FORGE_PORT)}/__job-logs/${repository.fullName}/${rest.split("/")[3] ?? ""}` });
  } else if (/^\/actions\/runs\/\d+\/jobs$/.test(rest)) {
    const jobs = repository.jobs?.[rest.split("/")[3] ?? ""] ?? [];
    send(response, 200, { total_count: jobs.length, jobs });
  } else if (rest === "/deployments" && repository.platformDeployments !== undefined) {
    send(response, 200, repository.platformDeployments);
  } else if (/^\/deployments\/\d+\/statuses$/.test(rest) && repository.platformStatuses !== undefined) {
    send(response, 200, repository.platformStatuses[rest.split("/")[2] ?? ""] ?? []);
  } else if (rest === "/actions/workflows/deploy.yml/runs" && repository.deployRuns !== undefined) {
    send(response, 200, { total_count: repository.deployRuns.length, workflow_runs: repository.deployRuns });
  } else if (rest.startsWith("/contents/") && repository.rawFilesAtRef?.[url.searchParams.get("ref") ?? ""]?.[decodeURIComponent(rest.slice("/contents/".length))] !== undefined) {
    send(response, 200, repository.rawFilesAtRef?.[url.searchParams.get("ref") ?? ""]?.[decodeURIComponent(rest.slice("/contents/".length))]);
  } else if (rest.startsWith("/contents/") && repository.rawFiles?.[decodeURIComponent(rest.slice("/contents/".length))] !== undefined) {
    send(response, 200, repository.rawFiles?.[decodeURIComponent(rest.slice("/contents/".length))]);
  } else if (rest.startsWith("/contents/") && repository.filesAtRef?.[url.searchParams.get("ref") ?? ""]?.[decodeURIComponent(rest.slice("/contents/".length))] !== undefined) {
    const text = repository.filesAtRef?.[url.searchParams.get("ref") ?? ""]?.[decodeURIComponent(rest.slice("/contents/".length))] ?? "";
    send(response, 200, { type: "file", encoding: "base64", content: Buffer.from(text, "utf8").toString("base64") });
  } else if (rest.startsWith("/compare/") && repository.compare?.[decodeURIComponent(rest.slice("/compare/".length))] !== undefined) {
    send(response, 200, repository.compare?.[decodeURIComponent(rest.slice("/compare/".length))]);
  } else if (rest.startsWith("/contents/") && repository.files?.[decodeURIComponent(rest.slice("/contents/".length))] !== undefined) {
    const text = repository.files?.[decodeURIComponent(rest.slice("/contents/".length))] ?? "";
    send(response, 200, { type: "file", encoding: "base64", content: Buffer.from(text, "utf8").toString("base64") });
  } else if (rest === "/releases/latest") {
    const latest = findLatestRelease(repository);
    send(response, latest === undefined ? 404 : 200, latest ?? { message: "Not Found" });
  } else {
    send(response, 404, { message: "Not Found" });
  }
}

function answer(request: IncomingMessage, response: ServerResponse): void {
  handle(request, response).catch((error: unknown) => {
    console.error(`fake forge: answering ${request.method ?? "?"} ${request.url ?? "?"} failed: ${error instanceof Error ? error.message : "unknown"}`);
    send(response, 500, { message: "Fake forge failure" });
  });
}

// One state, two origins: the forge's, and the services' (Grafana, npm) that production serves from other hosts. The
// forge's origin (which Playwright waits for) opens only once the services' is listening.
createFakeForgeServer(answer).listen(FAKE_SERVICES_PORT, "127.0.0.1", () => {
  createFakeForgeServer(answer).listen(FAKE_FORGE_PORT, "127.0.0.1");
});
