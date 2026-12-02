"use client";

// A counter that rises every `everyMs` while the page is visible, and once at once when a hidden page becomes visible
// again: give it to `useClientRead` as its `version` to re-read a live route on a schedule without asking anything
// while nobody looks (MON-1, refreshed every minute while the Monitoring tab is open).
import { useEffect, useState } from "react";

export function useVisibleInterval(everyMs: number): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const bump = () => {
      setTick((current) => current + 1);
    };
    const start = () => {
      if (timer === null) {
        timer = setInterval(bump, everyMs);
      }
    };
    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        bump();
        start();
      } else {
        stop();
      }
    };
    if (document.visibilityState === "visible") {
      start();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [everyMs]);
  return tick;
}
