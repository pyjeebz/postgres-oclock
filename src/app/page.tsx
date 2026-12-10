export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">POSTGRES O&apos;CLOCK</h1>
      <p className="font-mono text-lg text-emerald-400">SELECT * FROM crowd;</p>
      <p className="max-w-sm text-sm text-neutral-400">
        Scan the QR code on your table. Your phone becomes one pixel of the room.
      </p>
    </main>
  );
}
