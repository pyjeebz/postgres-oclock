"use client";

import { RoomMap } from "./RoomMap";
import { useClock } from "./useClock";
import { useRoomState } from "./useRoomState";
import { useShows } from "./useShows";

export function Projector({ qr, joinUrl }: { qr: string; joinUrl: string }) {
  const { clock } = useClock();
  const shows = useShows();
  const room = useRoomState();

  return (
    <main className="grid min-h-dvh grid-cols-[1fr_auto] gap-12 p-12">
      <section className="flex flex-col gap-8">
        <header>
          <h1 className="text-7xl font-black tracking-tight">POSTGRES O&apos;CLOCK</h1>
          <p className="mt-2 font-mono text-3xl text-emerald-400">SELECT * FROM crowd;</p>
        </header>
        <RoomMap clock={clock} shows={shows} zones={room?.zones ?? {}} />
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
  );
}
