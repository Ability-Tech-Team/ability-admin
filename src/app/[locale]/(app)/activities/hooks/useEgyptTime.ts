"use client";

import { useMemo, useSyncExternalStore } from "react";
import { toEgyptTime, type EgyptTime } from "../openingHours";

const MINUTE = 60_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 10_000);
  return () => clearInterval(timer);
}

/** The time in Egypt, kept up to date to the minute; null on the server. */
export function useEgyptTime(): EgyptTime | null {
  const minute = useSyncExternalStore<number | null>(
    subscribe,
    () => Math.floor(Date.now() / MINUTE),
    () => null,
  );
  return useMemo(() => (minute === null ? null : toEgyptTime(new Date(minute * MINUTE))), [minute]);
}
