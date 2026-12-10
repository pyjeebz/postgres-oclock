"use client";

import { useEffect } from "react";
import { roomApi } from "./api";
import type { ServerClock } from "./clock";

function pixelId() {
  try {
    let id = localStorage.getItem("pixel-id");
    if (!id) localStorage.setItem("pixel-id", (id = crypto.randomUUID()));
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

/** Check in every 30 s so the projector can count this phone and its clock error. */
export function useHello(zone: number, clock: ServerClock, code: string | null = null) {
  useEffect(() => {
    const pid = pixelId();
    const send = () => {
      const s = clock.state;
      void roomApi(code).hello({
        pid,
        zone,
        err: s.synced ? s.err : null,
        clock_offset: s.synced ? s.offset : null,
        first_err: s.synced ? s.firstErr : null,
      });
    };
    send();
    const timer = setInterval(send, 30_000);
    const off = clock.subscribe((s) => s.synced && send());
    return () => {
      clearInterval(timer);
      off();
    };
  }, [zone, clock, code]);
}
