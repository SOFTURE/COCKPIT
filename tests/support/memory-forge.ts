// A stateful fake forge for answer tests: one fictional repository's labels and issues, the calls it received, and
// scripted failures of the issue creation; and its workflows, their files (WD-2) and the dispatches it received (WD-1), with scripted
// dispatch failures. Only the calls COCKPIT's answer and broadcast paths make are answered.
import type { FakeFetchCall } from "@softure-ai/testing";
import { TEST_FORGE_API } from "./fake-forge-routes.ts";

export interface MemoryIssue {
  number: number;
  title: string;
  body: string;
  labels: string[];
  state: "open" | "closed";
  createdAt: string;
}

/** How the next issue creations fail: refused, down, or created but the answer is lost (a 504 after the write). */
export type CreateFailure = { readonly status: number; readonly created?: boolean };

/** How the next dispatches fail: an HTTP status, or no answer at all (`status: null`, after the run started). */
export type DispatchFailure = { readonly status: number | null };

export interface MemoryDispatch {
  readonly workflow: string;
  readonly ref: string;
  readonly inputs: Record<string, string>;
  /** The run it started (its id). */
  readonly runId: number;
}

export interface MemoryForge {
  readonly fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  readonly calls: FakeFetchCall[];
  readonly issues: MemoryIssue[];
  labels: Set<string>;
  /** Consumed one per creation. */
  readonly createFailures: CreateFailure[];
  /** The next issue listings that answer 503, counted down. */
  failingListings: number;
  /** What `created_at` the next issue gets. */
  now: () => Date;
  /** The repository's workflows as the forge lists them. */
  workflows: { path: string; name: string; state: string }[];
  /** Text files on the default branch, served through the contents API (WD-2: workflow files); others answer 404. */
  files: Record<string, string>;
  /** Every dispatch that started a run. */
  readonly dispatches: MemoryDispatch[];
  /** Consumed one per dispatch. */
  readonly dispatchFailures: DispatchFailure[];
  /** Whether a dispatch answers 200 with its run (`return_run_details`) or a bare 204. */
  dispatchAnswer: "run" | "empty";
  close(number: number): void;
  issueUrl(number: number): string;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export function createMemoryForge(fullName: string, now: () => Date = () => new Date()): MemoryForge {
  const base = `${TEST_FORGE_API}/repos/${fullName}`;
  const forge: MemoryForge = {
    calls: [],
    issues: [],
    labels: new Set(["cockpit"]),
    createFailures: [],
    failingListings: 0,
    now,
    workflows: [{ path: ".github/workflows/quality.yml", name: "Quality review", state: "active" }],
    files: {},
    dispatches: [],
    dispatchFailures: [],
    dispatchAnswer: "run",
    close(number) {
      const issue = forge.issues.find((candidate) => candidate.number === number);
      if (issue !== undefined) {
        issue.state = "closed";
      }
    },
    issueUrl: (number) => `https://forge.example.test/${fullName}/issues/${String(number)}`,
    fetch: async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const method = (init?.method ?? "GET").toUpperCase();
      const body = typeof init?.body === "string" ? init.body : null;
      let parsed: unknown;
      try {
        parsed = body === null ? undefined : JSON.parse(body);
      } catch {
        parsed = undefined;
      }
      forge.calls.push({ method, url, headers: {}, body, json: parsed });
      // Yield once, so two answers at once interleave as two requests would.
      await Promise.resolve();

      if (method === "GET" && url === base) {
        return json(200, { full_name: fullName, default_branch: "main" });
      }
      if (method === "GET" && url.startsWith(`${base}/labels/`)) {
        const label = decodeURIComponent(url.slice(`${base}/labels/`.length));
        return forge.labels.has(label) ? json(200, { name: label }) : json(404, { message: "Not Found" });
      }
      if (method === "GET" && url.startsWith(`${base}/issues?`)) {
        if (forge.failingListings > 0) {
          forge.failingListings -= 1;
          return json(503, { message: "Scripted failure" });
        }
        const label = new URL(url).searchParams.get("labels") ?? "";
        const listed = [...forge.issues]
          .filter((issue) => issue.labels.includes(label))
          .reverse()
          .map((issue) => ({
            number: issue.number,
            title: issue.title,
            state: issue.state,
            body: issue.body,
            html_url: forge.issueUrl(issue.number),
            created_at: issue.createdAt,
            closed_at: issue.state === "closed" ? issue.createdAt : null,
          }));
        return json(200, listed);
      }
      if (method === "GET" && url.startsWith(`${base}/actions/workflows?`)) {
        return json(200, { total_count: forge.workflows.length, workflows: forge.workflows.map((workflow, index) => ({ id: index + 1, ...workflow })) });
      }
      if (method === "GET" && url.startsWith(`${base}/contents/`)) {
        const text = forge.files[decodeURIComponent(url.slice(`${base}/contents/`.length))];
        return text === undefined ? json(404, { message: "Not Found" }) : json(200, { type: "file", encoding: "base64", content: Buffer.from(text).toString("base64") });
      }
      const dispatchPrefix = `${base}/actions/workflows/`;
      const isDispatch = url.startsWith(dispatchPrefix) && url.endsWith("/dispatches");
      if (method === "POST" && isDispatch) {
        const workflow = decodeURIComponent(url.slice(dispatchPrefix.length, -"/dispatches".length));
        const failure = forge.dispatchFailures.shift();
        if (failure !== undefined && failure.status !== null) {
          return json(failure.status, { message: "Scripted failure" });
        }
        if (!forge.workflows.some((candidate) => candidate.path.endsWith(`/${workflow}`))) {
          return json(404, { message: "Not Found" });
        }
        const request = parsed as { ref: string; inputs: Record<string, string> };
        const runId = 900 + forge.dispatches.length;
        forge.dispatches.push({ workflow, ref: request.ref, inputs: request.inputs, runId });
        if (failure !== undefined) {
          throw new TypeError("fetch failed: the connection closed before the answer");
        }
        return forge.dispatchAnswer === "run"
          ? json(200, { workflow_run_id: runId, run_url: `${base}/actions/runs/${String(runId)}`, html_url: `https://forge.example.test/${fullName}/actions/runs/${String(runId)}` })
          : new Response(null, { status: 204 });
      }
      if (method === "POST" && url === `${base}/issues`) {
        const failure = forge.createFailures.shift();
        if (failure !== undefined && failure.created !== true) {
          return json(failure.status, { message: "Scripted failure" });
        }
        const request = parsed as { title: string; body: string; labels: string[] };
        const issue: MemoryIssue = {
          number: forge.issues.length + 1,
          title: request.title,
          body: request.body,
          labels: [...request.labels],
          state: "open",
          createdAt: forge.now().toISOString(),
        };
        forge.issues.push(issue);
        if (failure !== undefined) {
          return json(failure.status, { message: "The answer was lost" });
        }
        return json(201, { number: issue.number, html_url: forge.issueUrl(issue.number) });
      }
      return json(404, { message: "Not Found" });
    },
  };
  return forge;
}

export interface MemoryForges {
  /** Routes each request to the forge of its repository. */
  readonly fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  /** Every forge's calls, in the order they arrived. */
  readonly calls: FakeFetchCall[];
  get(fullName: string): MemoryForge;
}

/** Several fictional repositories behind one fetch, for work that reaches more than one project. */
export function createMemoryForges(fullNames: readonly string[], now: () => Date = () => new Date()): MemoryForges {
  const forges = new Map(fullNames.map((fullName) => [fullName, createMemoryForge(fullName, now)]));
  const calls: FakeFetchCall[] = [];
  return {
    calls,
    get(fullName) {
      const forge = forges.get(fullName);
      if (forge === undefined) {
        throw new Error(`createMemoryForges: no forge for ${fullName}`);
      }
      return forge;
    },
    fetch: async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const forge = [...forges.entries()].find(([fullName]) => {
        const base = `${TEST_FORGE_API}/repos/${fullName}`;
        return url === base || url.startsWith(`${base}/`);
      })?.[1];
      if (forge === undefined) {
        calls.push({ method: (init?.method ?? "GET").toUpperCase(), url, headers: {}, body: null, json: undefined });
        return json(404, { message: "Not Found" });
      }
      const response = await forge.fetch(input, init);
      const call = forge.calls.at(-1);
      if (call !== undefined) {
        calls.push(call);
      }
      return response;
    },
  };
}
