"use client";

import { useEffect, useRef, useState } from "react";
import { spotOf } from "./layout";
import { current, render } from "./shows";
import { useClock } from "./useClock";
import { useFreshBuild } from "./useFreshBuild";
import { useHello } from "./useHello";
import { useShows } from "./useShows";
import { SyncClock, type SyncClockHandle } from "./SyncClock";

export function Pixel({ zone, code = null, roomName }: { zone: number; code?: string | null; roomName?: string }) {
  const spot = spotOf(zone);
  const { clock, state } = useClock();
  const shows = useShows(code);
  useHello(spot.zone, clock, code);
  const screen = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLParagraphElement>(null);
  const syncBox = useRef<HTMLDivElement>(null);
  const syncClock = useRef<SyncClockHandle>(null);
  const [joined, setJoined] = useState(false);
  useFreshBuild(clock, shows);

  // After an automatic reload, carry on as a joined pixel.
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
      if (sessionStorage.getItem("joined")) setJoined(true);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      if (joined) sessionStorage.setItem("joined", "1");
    } catch {}
  }, [joined]);
  const [live, setLive] = useState(false);

  // The render loop: every frame, ask render() what colour this spot is right now.
  useEffect(() => {
    let raf = 0;
    let wasLive = false;
    const tick = () => {
      const t = clock.now();
      const show = current(shows.current, t);
      const frame = show ? render(show, spot, t) : null;
      if (screen.current) screen.current.style.background = frame?.color ?? "#000";
      if (caption.current) caption.current.textContent = frame?.text ?? "";
      if (syncBox.current) syncBox.current.style.display = frame?.sync ? "flex" : "none";
      if (frame?.sync) syncClock.current?.update(t);
      if (!!frame !== wasLive) setLive((wasLive = !!frame));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clock, shows, spot]);

  // Keep the screen awake once joined, and again whenever the tab comes back.
  useEffect(() => {
    if (!joined) return;
    let lock: WakeLockSentinel | null = null;
    const grab = async () => {
      try {
        lock = await navigator.wakeLock?.request("screen");
      } catch {}
    };
    const onVis = () => document.visibilityState === "visible" && void grab();
    void grab();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release();
    };
  }, [joined]);

  return (
    <main
      ref={screen}
      className="fixed inset-0 flex select-none flex-col items-center justify-center gap-2 transition-none"
      style={{ background: "#000" }}
      onClick={() => setJoined(true)}
    >
      <p ref={caption} className="text-[45vw] font-black leading-none text-black/80" />
      <div ref={syncBox} className="flex-col items-center gap-6 px-4 text-center" style={{ display: "none" }}>
        <SyncClock ref={syncClock} />
        <p className="font-mono text-base text-white/80">
          {state.synced
            ? `your clock was ${Math.abs(state.firstOffset).toFixed(0)} ms off · now ±${state.err.toFixed(0)} ms`
            : "syncing…"}
        </p>
        <p className="text-sm tracking-[0.3em] text-white/60">EVERY PHONE · ONE POSTGRES CLOCK</p>
      </div>
      {!live && (
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-sm tracking-[0.3em] text-neutral-500">{roomName ? roomName.toUpperCase() : "POSTGRES O'CLOCK"} · ZONE {spot.zone}</p>
          {joined ? (
            <p className="text-lg text-neutral-300">You&apos;re a pixel. Keep this screen up.</p>
          ) : (
            <p className="rounded-full border border-emerald-400/60 px-6 py-3 text-lg text-emerald-300">Tap to join</p>
          )}
          <p className="font-mono text-sm text-neutral-500">
            {state.synced ? `clock synced to Postgres ±${state.err.toFixed(0)} ms` : "syncing with Postgres…"}
          </p>
        </div>
      )}
    </main>
  );
}
