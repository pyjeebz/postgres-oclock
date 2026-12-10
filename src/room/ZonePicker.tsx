import Link from "next/link";
import { COLS, ROWS } from "./layout";

/** The room as the audience sees it: stage at the top, back row at the bottom. */
export function ZonePicker({ base = "" }: { base?: string }) {
  const rows = Array.from({ length: ROWS }, (_, r) => ROWS - 1 - r);
  return (
    <div className="flex w-full max-w-md flex-col gap-2">
      <p className="text-center text-xs tracking-[0.3em] text-neutral-500">STAGE</p>
      {rows.map((row) => (
        <div key={row} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
          {Array.from({ length: COLS }, (_, col) => {
            const zone = row * COLS + col + 1;
            return (
              <Link
                key={zone}
                href={`${base}/t/${zone}`}
                className="rounded-md border border-neutral-700 py-3 text-center font-mono text-neutral-200 active:bg-emerald-500 active:text-black"
              >
                {zone}
              </Link>
            );
          })}
        </div>
      ))}
      <p className="text-center text-xs tracking-[0.3em] text-neutral-500">BACK</p>
    </div>
  );
}
