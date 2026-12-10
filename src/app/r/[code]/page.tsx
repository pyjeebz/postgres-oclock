import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getRoom } from "@/room/getRoom";
import { ZonePicker } from "@/room/ZonePicker";

async function Join({ params }: { params: PageProps<"/r/[code]">["params"] }) {
  const room = await getRoom((await params).code);
  if (!room) notFound();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <div>
        <p className="text-sm tracking-[0.3em] text-neutral-500">POSTGRES O&apos;CLOCK</p>
        <h1 className="text-4xl font-black tracking-tight">{room.name}</h1>
      </div>
      <p className="max-w-sm text-sm text-neutral-400">Tap the zone you&apos;re sitting in. Your phone becomes one pixel of the room.</p>
      <ZonePicker base={`/r/${room.code}`} />
    </main>
  );
}

export default function RoomJoinPage({ params }: PageProps<"/r/[code]">) {
  return (
    <Suspense>
      <Join params={params} />
    </Suspense>
  );
}
