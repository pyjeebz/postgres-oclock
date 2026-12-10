"use client";

import { useEffect, type RefObject } from "react";
import type { ServerClock } from "./clock";
import { current, type Show } from "./shows";

const MINE = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

/**
 * Phones stay open for the whole event, so they'd keep running old code after
 * a deploy. Check every 20 s and reload, but only when no show is playing.
 */
export function useFreshBuild(clock: ServerClock, shows: RefObject<Show[]>) {
  useEffect(() => {
    if (MINE === "dev") return;
    let stale = false;
    const check = async () => {
      if (!stale) {
        try {
          const res = await fetch("/api/build", { cache: "no-store" });
          const { id } = await res.json();
          stale = !!id && id !== "dev" && id !== MINE;
        } catch {}
      }
      if (stale && !current(shows.current, clock.now())) location.reload();
    };
    const t = setInterval(check, 20_000);
    return () => clearInterval(t);
  }, [clock, shows]);
}
