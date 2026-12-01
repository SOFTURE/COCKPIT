"use client";

// The one way a screen shows data that is slow to read (the forge's workflow list on Actions, the token's repository
// list on Settings): the screen renders at once without it, and the part that needs it reads it from its own route
// with a plain `fetch` once it is on screen, showing its own loader until the answer comes. Neither a server action
// (the router runs those one at a time together with navigations) nor a promise streamed into the page (the router
// holds every navigation until the page's stream ends) may carry a slow read: both froze every link of the app.
import { useEffect, useState } from "react";
import type { z } from "zod";

export type ClientRead<Value> =
  | { readonly status: "loading" }
  | { readonly status: "loaded"; readonly value: Value }
  /** The route failed or answered something else (the server logged why); the part says so. */
  | { readonly status: "failed" };

const LOADING = { status: "loading" } as const;
const FAILED = { status: "failed" } as const;

/** Reads the route and narrows its JSON with the schema; a failure of any kind answers `failed`. */
export async function readRoute<Value>(url: string, schema: z.ZodType<Value>, signal?: AbortSignal): Promise<ClientRead<Value>> {
  try {
    const response = await fetch(url, { cache: "no-store", ...(signal === undefined ? {} : { signal }) });
    if (!response.ok) {
      return FAILED;
    }
    const parsed = schema.safeParse(await response.json());
    return parsed.success ? { status: "loaded", value: parsed.data } : FAILED;
  } catch {
    // A lost connection or an aborted read: the part shows the failure, or is gone already.
    return FAILED;
  }
}

/**
 * The route's answer: loading until it comes. A new `version` reads the route again (after a write that changes the
 * answer) and keeps the last answer shown until the new one comes. `schema` is a module constant.
 */
export function useClientRead<Value>(url: string, schema: z.ZodType<Value>, version = 0): ClientRead<Value> {
  const [state, setState] = useState<ClientRead<Value>>(LOADING);
  useEffect(() => {
    const controller = new AbortController();
    void readRoute(url, schema, controller.signal).then((next) => {
      if (!controller.signal.aborted) {
        setState(next);
      }
    });
    return () => {
      controller.abort();
    };
  }, [url, schema, version]);
  return state;
}
