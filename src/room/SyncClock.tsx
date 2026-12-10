"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";

export type SyncClockHandle = { update: (t: number) => void };

/** Postgres time as seconds.hundredths, with a bar sweeping once per second. */
export const SyncClock = forwardRef<SyncClockHandle, { big?: boolean }>(function SyncClock({ big }, ref) {
  const digits = useRef<HTMLParagraphElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    update(t: number) {
      if (digits.current) digits.current.textContent = ((t / 1000) % 60).toFixed(2).padStart(5, "0");
      if (bar.current) bar.current.style.transform = `scaleX(${(t % 1000) / 1000})`;
    },
  }));
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <p ref={digits} className={`font-mono font-black tabular-nums text-white ${big ? "text-[12rem]" : "text-[22vw]"} leading-none`}>
        00.00
      </p>
      <div className="h-3 w-4/5 overflow-hidden rounded-full bg-white/15">
        <div ref={bar} className="h-full w-full origin-left bg-white" style={{ transform: "scaleX(0)" }} />
      </div>
    </div>
  );
});
