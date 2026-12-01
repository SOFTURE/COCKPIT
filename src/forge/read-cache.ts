// A stale-while-revalidate cache of slow reads, kept in the server process so a screen that shows them does not wait
// for the forge on every visit. A fresh value is served as it is; a stale one is served at once while one background
// read replaces it; a failed read keeps the last good value; reads of one key that arrive while the forge answers
// share that read. Keys are few (one per distinct input); the oldest is dropped past `maxKeys`.
import type { Clock } from "@softure-ai/core";

export interface ReadCacheOptions<Value> {
  /** Reads the value for a key; null when the read failed (the cache keeps the last good value). */
  readonly read: (key: string) => Promise<Value | null>;
  readonly clock: Clock;
  /** How long a value is served without a new read. */
  readonly freshMs: number;
  /** How many keys are kept; the least recently read one is dropped first. */
  readonly maxKeys?: number;
  /** Called when a read throws (a bug in the reader); the last good value stays. */
  readonly onError?: (key: string, error: unknown) => void;
}

export interface ReadCache<Value> {
  /** The key's value, read only when there is none or it is stale; null while no read of it has succeeded. */
  get(key: string): Promise<Value | null>;
  /** Resolves once no read is running (for tests). */
  settled(): Promise<void>;
}

interface Entry<Value> {
  readonly value: Value;
  readonly readAt: number;
}

const DEFAULT_MAX_KEYS = 16;

export function createReadCache<Value>({ read, clock, freshMs, maxKeys = DEFAULT_MAX_KEYS, onError }: ReadCacheOptions<Value>): ReadCache<Value> {
  const entries = new Map<string, Entry<Value>>();
  const running = new Map<string, Promise<Value | null>>();

  function store(key: string, entry: Entry<Value>): void {
    entries.delete(key);
    entries.set(key, entry);
    for (const oldest of entries.keys()) {
      if (entries.size <= maxKeys) {
        break;
      }
      entries.delete(oldest);
    }
  }

  function startRead(key: string): Promise<Value | null> {
    const shared = running.get(key);
    if (shared !== undefined) {
      return shared;
    }
    const readAt = clock.now().getTime();
    const pending = read(key)
      .then((value) => {
        if (value !== null) {
          store(key, { value, readAt });
        }
        return entries.get(key)?.value ?? null;
      })
      .catch((error: unknown) => {
        onError?.(key, error);
        return entries.get(key)?.value ?? null;
      })
      .finally(() => {
        running.delete(key);
      });
    running.set(key, pending);
    return pending;
  }

  return {
    get: async (key) => {
      const entry = entries.get(key);
      if (entry === undefined) {
        return startRead(key);
      }
      if (clock.now().getTime() - entry.readAt >= freshMs) {
        // Deliberately not awaited: the stale value answers now, the background read replaces it for the next visit.
        void startRead(key);
      }
      return entry.value;
    },
    settled: async () => {
      await Promise.all([...running.values()]);
    },
  };
}
