"use client";

import { useEffect, useState } from "react";
import type { ServerClock } from "./clock";
import { ZONES } from "./layout";
import type { RoomState } from "./useRoomState";

/** The engineering, on screen between shows: four Supabase pieces, each with a live number. */
export function HowItWorks({ room, clock }: { room: RoomState | null; clock: ServerClock }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setNow(clock.now()), 1000);
    return () => clearInterval(t);
  }, [clock]);

  const err = room?.sync.err_median;
  const next = room?.autoplay.next_at;
  const inSec = next && now ? Math.max(0, Math.round((next - now) / 1000)) : null;

  const steps = [
    {
      title: "Postgres is the clock",
      code: "now_ms() → clock_timestamp()",
      live: err != null ? `phones agree ±${Math.round(err)} ms` : "phones syncing…",
    },
    {
      title: "A trigger is the conductor",
      code: "insert into shows → realtime.send()",
      live: `${room?.shows ?? 0} shows · 1 message each`,
    },
    {
      title: "Every phone does the maths",
      code: "render(show, seat, time)",
      live: `${ZONES} zones · 60 fps · 0 colours sent`,
    },
    {
      title: "Cron is the sequencer",
      code: "pg_cron · autoplay_tick()",
      live: room?.autoplay.on ? (inSec != null ? `next set in ${inSec}s` : "on") : "off: stage is driving",
    },
    {
      title: "RLS is the lock",
      code: "phones: select only",
      live: "listen, never broadcast",
    },
  ];

  return (
    <div className="grid grid-cols-5 gap-4">
      {steps.map((s, i) => (
        <div key={s.title} className="rounded-xl border border-neutral-800 p-4">
          <p className="text-sm text-neutral-500">{i + 1}</p>
          <p className="text-lg font-semibold leading-tight">{s.title}</p>
          <p className="mt-1 font-mono text-sm text-emerald-400/80">{s.code}</p>
          <p className="mt-2 font-mono text-base tabular-nums text-neutral-200">{s.live}</p>
        </div>
      ))}
    </div>
  );
}
