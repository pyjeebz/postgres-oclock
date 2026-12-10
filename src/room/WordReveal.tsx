"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { SPELL_STEP } from "./shows";

export type WordRevealHandle = { update: (elapsed: number) => void };

/** Projector takeover: each letter appears as its zone lights up, in spelling order. */
export const WordReveal = forwardRef<WordRevealHandle, { lines: string[] }>(function WordReveal({ lines }, ref) {
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  useImperativeHandle(ref, () => ({
    update(elapsed: number) {
      letters.current.forEach((el, i) => {
        if (!el) return;
        const on = elapsed >= i * SPELL_STEP;
        el.style.opacity = on ? "1" : "0.08";
        el.style.transform = on ? "translateY(0)" : "translateY(0.15em)";
      });
    },
  }));
  let i = 0;
  return (
    <div className="fixed inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-black">
      <p className="text-2xl tracking-[0.4em] text-neutral-400">SPELLED BY {lines.join("").replace(/ /g, "").length} PHONES · TURN AROUND</p>
      {lines.map((line, r) => (
        <p key={r} className="font-mono text-[9rem] font-black leading-none text-emerald-400">
          {[...line].map((ch, j) => {
            if (ch === " ") return <span key={j}>&nbsp;</span>;
            const idx = i++; // spelling order, fixed at render time
            return (
              <span
                key={j}
                ref={(el) => {
                  letters.current[idx] = el;
                }}
                className="inline-block transition-all duration-300"
                style={{ opacity: 0.08 }}
              >
                {ch}
              </span>
            );
          })}
        </p>
      ))}
    </div>
  );
});
