// The Claude Code routines API (CT-10, behind the Claude Code provider since CT-20): the one call COCKPIT makes there,
// firing a routine's trigger with a text.
// POST <base>/v1/claude_code/routines/<trigger_id>/fire, the token as a bearer. A failure comes back as the HTTP status
// and one short reason word; the token, the URL and the answer's text never leave this file, and are never logged. A
// success keeps only the session the answer names (its id and https address), read from at most 4 KB of the answer.
import type { FetchFunction } from "@softure-ai/core";
import { z } from "zod";
import type { FireFailureReason, FireResult } from "../contract.ts";

export const DEFAULT_ROUTINES_API_URL = "https://api.anthropic.com";
export const ANTHROPIC_VERSION = "2023-06-01";
export const ROUTINES_BETA = "experimental-cc-routine-2026-04-01";
/** How long one fire may take before it counts as failed. */
export const FIRE_TIMEOUT_MS = 10_000;
/** The most of a fire answer that is read; a longer answer names no session. */
export const MAX_ANSWER_BYTES = 4096;
/** The longest session address kept. */
export const MAX_SESSION_URL_LENGTH = 500;

export interface FireRequest {
  readonly triggerId: string;
  readonly token: string;
  readonly text: string;
}

export interface RoutinesApi {
  fire(request: FireRequest): Promise<FireResult>;
}

export interface RoutinesApiOptions {
  readonly baseUrl?: string;
  readonly fetch?: FetchFunction;
  readonly timeoutMs?: number;
}

/** The base URL from ROUTINES_API_URL (the e2e points it at a fake), else the Anthropic API. */
export function getRoutinesApiUrl(env: Readonly<Record<string, string | undefined>>): string {
  const url = env.ROUTINES_API_URL?.trim() ?? "";
  return url === "" ? DEFAULT_ROUTINES_API_URL : url;
}

function toReason(status: number): FireFailureReason {
  if (status === 429) {
    return "rate_limited";
  }
  if (status === 401) {
    return "unauthorized";
  }
  if (status === 403) {
    return "forbidden";
  }
  if (status === 404) {
    return "not_found";
  }
  return status >= 500 ? "server_error" : "rejected";
}

function toRetryAfter(value: string | null): number | null {
  if (value === null || value.trim() === "") {
    return null;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds);
  }
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, Math.ceil((date - Date.now()) / 1000)) : null;
}

const triggerIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);

// The documented answer: {"type": "routine_fire", "claude_code_session_id": "...", "claude_code_session_url": "..."}.
const sessionIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const sessionUrlSchema = z
  .string()
  .max(MAX_SESSION_URL_LENGTH)
  // The table's check asks for the literal prefix: a URL that only parses as https (`HTTPS://`, a leading space) would
  // fail the write that records the fire, and an unrecorded fire is sent again.
  .refine((value) => value.startsWith("https://") && URL.canParse(value));
const answerSchema = z.object({ claude_code_session_id: z.unknown(), claude_code_session_url: z.unknown() }).partial();

/** At most `limit` bytes of the body as text; null when it is longer. The rest is never read. */
async function readBoundedText(response: Response, limit: number): Promise<string | null> {
  const reader = response.body?.getReader();
  if (reader === undefined) {
    return "";
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** The session a fire started, from its answer; each field null when the answer does not name it well. */
async function readSession(response: Response): Promise<{ sessionId: string | null; sessionUrl: string | null }> {
  const none = { sessionId: null, sessionUrl: null };
  let text: string | null;
  try {
    text = await readBoundedText(response, MAX_ANSWER_BYTES);
  } catch {
    return none;
  }
  if (text === null || text.trim() === "") {
    return none;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return none;
  }
  const answer = answerSchema.safeParse(json);
  if (!answer.success) {
    return none;
  }
  const sessionId = sessionIdSchema.safeParse(answer.data.claude_code_session_id);
  const sessionUrl = sessionUrlSchema.safeParse(answer.data.claude_code_session_url);
  return { sessionId: sessionId.success ? sessionId.data : null, sessionUrl: sessionUrl.success ? sessionUrl.data : null };
}

export function createRoutinesApi(options: RoutinesApiOptions = {}): RoutinesApi {
  const baseUrl = (options.baseUrl ?? DEFAULT_ROUTINES_API_URL).replace(/\/+$/, "");
  const fetchFunction: FetchFunction = options.fetch ?? ((input, init) => fetch(input, init));
  const timeoutMs = options.timeoutMs ?? FIRE_TIMEOUT_MS;
  return {
    fire: async ({ triggerId, token, text }) => {
      // The id is checked when stored; checked again so nothing can bend the path.
      if (!triggerIdSchema.safeParse(triggerId).success) {
        return { ok: false, status: null, reason: "rejected", retryAfterSeconds: null };
      }
      let response: Response;
      try {
        response = await fetchFunction(`${baseUrl}/v1/claude_code/routines/${triggerId}/fire`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "anthropic-version": ANTHROPIC_VERSION,
            "anthropic-beta": ROUTINES_BETA,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        // The error's text may hold the URL; only its kind is kept.
        const isTimeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
        return { ok: false, status: null, reason: isTimeout ? "timeout" : "unreachable", retryAfterSeconds: null };
      }
      if (response.ok) {
        // A success names the session it started; only that is read from it, never echoed into a message.
        return { ok: true, status: response.status, ...(await readSession(response)) };
      }
      // A refusal's body is not needed and may echo the request: it is drained, never read.
      await response.body?.cancel().catch(() => undefined);
      return {
        ok: false,
        status: response.status,
        reason: toReason(response.status),
        retryAfterSeconds: response.status === 429 ? toRetryAfter(response.headers.get("retry-after")) : null,
      };
    },
  };
}
