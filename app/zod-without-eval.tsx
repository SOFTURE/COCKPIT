"use client";
// Zod compiles object parsers with `new Function` and first probes whether it may: under the page policy (#312) that
// probe is a blocked eval the browser reports on every screen whose form parses input. Jitless skips the probe in the
// browser; the server keeps the compiled parsers.
import { config } from "zod";

if (typeof window !== "undefined") {
  config({ jitless: true });
}

/** Renders nothing: mounting it loads the module above before any form parses. */
export function ZodWithoutEval(): null {
  return null;
}
