import Link from "next/link";
import { ZonePicker } from "@/room/ZonePicker";

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <div>
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">POSTGRES O&apos;CLOCK</h1>
        <p className="font-mono text-lg text-emerald-400">SELECT * FROM crowd;</p>
      </div>
      <p className="max-w-sm text-sm text-neutral-400">Tap the zone you&apos;re sitting in. Your phone becomes one pixel of the room.</p>
      <ZonePicker />
      <Link href="/host" className="mt-4 text-sm text-neutral-500 underline-offset-4 hover:text-emerald-400 hover:underline">
        Host your own room →
      </Link>
    </main>
  );
}
