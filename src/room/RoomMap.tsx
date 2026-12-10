"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { ServerClock } from "./clock";
import { ALL_SPOTS, COLS, ROWS } from "./layout";
import { current, render, type Show } from "./shows";

/**
 * The floor map, lit by the same render() the phones run: the projector
 * doesn't receive colours, it computes them exactly like a phone would.
 */
export function RoomMap({
  clock,
  shows,
  zones,
}: {
  clock: ServerClock;
  shows: RefObject<Show[]>;
  zones: Record<string, number>;
}) {
  const cells = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const t = clock.now();
      const show = current(shows.current, t);
      ALL_SPOTS.forEach((spot, i) => {
        const el = cells.current[i];
        if (el) el.style.background = (show && render(show, spot, t)?.color) || "#0b0b0b";
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clock, shows]);

  // Audience view: stage at the top, back row (row 0) at the bottom.
  const order = Array.from({ length: ROWS }, (_, r) => ROWS - 1 - r).flatMap((row) =>
    Array.from({ length: COLS }, (_, col) => row * COLS + col),
  );

  return (
    <div className="flex w-full flex-col gap-3">
      <p className="text-center text-sm tracking-[0.4em] text-neutral-600">STAGE</p>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
        {order.map((i) => {
          const zone = i + 1;
          const n = zones[zone] ?? 0;
          return (
            <div
              key={zone}
              ref={(el) => {
                cells.current[i] = el;
              }}
              className="relative aspect-[4/3] rounded-xl border"
              style={{ borderColor: n ? "rgb(52 211 153 / 0.6)" : "rgb(64 64 64)" }}
            >
              <span className="absolute left-2 top-1 font-mono text-sm text-neutral-400 mix-blend-difference">{zone}</span>
              {n > 0 && (
                <span className="absolute bottom-1 right-2 font-mono text-lg font-bold text-emerald-300 mix-blend-difference">{n}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
