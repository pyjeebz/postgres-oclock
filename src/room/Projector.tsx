"use client";

import { useEffect, useRef, useState } from "react";
import { useFreshBuild } from "./useFreshBuild";
import { HowItWorks } from "./HowItWorks";
import { RoomMap } from "./RoomMap";
import { current, spellLines } from "./shows";
import { WordReveal, type WordRevealHandle } from "./WordReveal";
import type { SyncClockHandle } from "./SyncClock";
import { SyncProof } from "./SyncProof";
import { useClock } from "./useClock";
import { useRoomState } from "./useRoomState";
import { useShows } from "./useShows";

export function Projector({ qr, joinUrl, code = null, roomName }: { qr: string; joinUrl: string; code?: string | null; roomName?: string }) {
  const { clock } = useClock();
  const shows = useShows(code);
  const room = useRoomState(code);
  const [takeover, setTakeover] = useState<{ name: string; lines?: string[] } | null>(null);
  const syncClock = useRef<SyncClockHandle>(null);
  const reveal = useRef<WordRevealHandle>(null);
  useFreshBuild(clock, shows);

  // Watch the shared timeline for shows that take over the projector.
  useEffect(() => {
    let raf = 0;
    let was: number | null = null;
    const tick = () => {
      const t = clock.now();
      const show = current(shows.current, t);
      const take = show && (show.name === "sync" || show.name === "spell") ? show : null;
      if ((take?.id ?? null) !== was) {
        was = take?.id ?? null;
        setTakeover(take && { name: take.name, lines: take.name === "spell" ? spellLines(take) : undefined });
      }
      if (take?.name === "sync") syncClock.current?.update(t);
      if (take?.name === "spell") reveal.current?.update(t - take.starts_at);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clock, shows]);

  return (
    <>
    {takeover?.name === "sync" && <SyncProof ref={syncClock} sync={room?.sync} />}
    {takeover?.name === "spell" && <WordReveal ref={reveal} lines={takeover.lines ?? []} />}
    <main className="grid min-h-dvh grid-cols-[1fr_auto] gap-12 p-12">
      <section className="flex flex-col gap-8">
        <header>
          <h1 className="text-7xl font-black tracking-tight">POSTGRES O&apos;CLOCK</h1>
          <p className="mt-2 font-mono text-3xl text-emerald-400">SELECT * FROM crowd;</p>
          {roomName && <p className="mt-3 text-3xl font-semibold text-neutral-300">{roomName}</p>}
        </header>
        <RoomMap clock={clock} shows={shows} zones={room?.zones ?? {}} />
        <HowItWorks room={room} clock={clock} />
      </section>
      <aside className="flex w-80 flex-col items-center gap-6 text-center">
        <div className="rounded-2xl bg-white p-4" dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="font-mono text-lg text-neutral-300">{joinUrl.replace(/^https?:\/\//, "")}</p>
        <div>
          <p className="text-8xl font-black tabular-nums text-emerald-400">{room?.live ?? "–"}</p>
          <p className="text-xl tracking-[0.3em] text-neutral-400">PIXELS LIVE</p>
        </div>
        {room?.sync.err_median != null && (
          <p className="font-mono text-lg text-neutral-400">
            clocks agree to ±{room.sync.err_median.toFixed(0)} ms
          </p>
        )}
      </aside>
    </main>
    </>
  );
}
