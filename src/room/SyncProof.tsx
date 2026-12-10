"use client";

import { forwardRef } from "react";
import { SyncClock, type SyncClockHandle } from "./SyncClock";
import type { RoomState } from "./useRoomState";

const ms = (v: number | null | undefined) => (v == null ? "–" : `${Math.round(v)} ms`);

/** Projector takeover: the same clock every phone shows, and how far apart they were before Postgres. */
export const SyncProof = forwardRef<SyncClockHandle, { sync: RoomState["sync"] | undefined }>(function SyncProof({ sync }, ref) {
  return (
    <div className="fixed inset-0 z-10 flex flex-col items-center justify-center gap-12 bg-black p-12">
      <p className="text-2xl tracking-[0.4em] text-neutral-400">SYNC PROOF · THE POSTGRES CLOCK</p>
      <SyncClock ref={ref} big />
      <div className="grid w-full max-w-5xl grid-cols-2 gap-8 text-center">
        <div className="rounded-2xl border border-red-500/40 p-8">
          <p className="text-xl tracking-[0.3em] text-red-300">BEFORE</p>
          <p className="mt-3 text-7xl font-black tabular-nums">{ms(sync?.offset_spread)}</p>
          <p className="mt-2 text-lg text-neutral-400">apart: each phone&apos;s own clock</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/60 p-8">
          <p className="text-xl tracking-[0.3em] text-emerald-300">AFTER</p>
          <p className="mt-3 text-7xl font-black tabular-nums">±{ms(sync?.err_median)}</p>
          <p className="mt-2 text-lg text-neutral-400">
            synced to Postgres · p95 ±{ms(sync?.err_p95)} · {sync?.n ?? 0} phones
          </p>
        </div>
      </div>
      <p className="font-mono text-xl text-neutral-500">offset = server − (t0 + t1) / 2 · error ≤ round trip / 2</p>
    </div>
  );
});
