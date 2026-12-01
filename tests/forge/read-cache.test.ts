// The stale-while-revalidate cache of slow reads (the Actions page's workflow listing): a fresh value answers at once,
// a stale one answers at once while one background read replaces it, reads of one key share one forge read, and a
// failed read keeps the last good value.
import { describe, expect, it } from "vitest";
import { createReadCache } from "../../src/forge/read-cache.ts";

const FRESH_MS = 120_000;
const START = new Date("2026-12-01T13:00:00Z");

/** A reader whose answers the test releases one by one, counting the reads per key. */
function controlledReader() {
  const pending: { readonly key: string; readonly resolve: (value: string | null) => void; readonly reject: (error: Error) => void }[] = [];
  const reads: string[] = [];
  return {
    read: (key: string) => {
      reads.push(key);
      return new Promise<string | null>((resolve, reject) => {
        pending.push({ key, resolve, reject });
      });
    },
    answer: (value: string | null) => {
      const next = pending.shift();
      if (next === undefined) {
        throw new Error("controlledReader: no read is waiting for an answer");
      }
      next.resolve(value);
    },
    fail: () => {
      pending.shift()?.reject(new Error("reader bug"));
    },
    reads,
  };
}

function setup(maxKeys?: number) {
  let now = START.getTime();
  const reader = controlledReader();
  const errors: string[] = [];
  const cache = createReadCache<string>({
    read: reader.read,
    clock: { now: () => new Date(now) },
    freshMs: FRESH_MS,
    ...(maxKeys === undefined ? {} : { maxKeys }),
    onError: (key) => errors.push(key),
  });
  return { cache, reader, errors, advance: (ms: number) => (now += ms) };
}

describe("createReadCache", () => {
  it("reads a key on its first get and serves the fresh value without reading again", async () => {
    const { cache, reader } = setup();
    const first = cache.get("a");
    reader.answer("one");
    expect(await first).toBe("one");
    expect(await cache.get("a")).toBe("one");
    expect(reader.reads).toEqual(["a"]);
  });

  it("shares one read between gets of the same key that arrive while it runs", async () => {
    const { cache, reader } = setup();
    const both = Promise.all([cache.get("a"), cache.get("a")]);
    reader.answer("one");
    expect(await both).toEqual(["one", "one"]);
    expect(reader.reads).toEqual(["a"]);
  });

  it("answers a stale value at once and replaces it with one background read", async () => {
    const { cache, reader, advance } = setup();
    const first = cache.get("a");
    reader.answer("one");
    await first;
    advance(FRESH_MS);
    expect(await cache.get("a")).toBe("one");
    expect(await cache.get("a")).toBe("one");
    expect(reader.reads).toEqual(["a", "a"]);
    reader.answer("two");
    await cache.settled();
    expect(await cache.get("a")).toBe("two");
  });

  it("keeps the last good value when a read fails or throws, and answers null before any good read", async () => {
    const { cache, reader, errors, advance } = setup();
    const none = cache.get("a");
    reader.answer(null);
    expect(await none).toBeNull();
    const first = cache.get("a");
    reader.answer("one");
    await first;
    advance(FRESH_MS);
    await cache.get("a");
    reader.fail();
    await cache.settled();
    expect(errors).toEqual(["a"]);
    expect(await cache.get("a")).toBe("one");
  });

  it("keeps each key apart and drops the least recently stored past maxKeys", async () => {
    const { cache, reader } = setup(1);
    const a = cache.get("a");
    reader.answer("for a");
    expect(await a).toBe("for a");
    const b = cache.get("b");
    reader.answer("for b");
    expect(await b).toBe("for b");
    const again = cache.get("a");
    expect(reader.reads).toEqual(["a", "b", "a"]);
    reader.answer("for a again");
    expect(await again).toBe("for a again");
  });
});
