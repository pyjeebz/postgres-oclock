"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

type Created = { code: string; name: string; stage_key: string };

export function HostForm() {
  const [name, setName] = useState("");
  const [room, setRoom] = useState<Created | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    setError(null);
    const { data, error } = await supabase().rpc("create_room", { name: name.trim() });
    setBusy(false);
    if (error) return setError(error.message);
    const created = data as Created;
    setRoom(created);
    // Pre-fill this browser's stage so the host can start right away.
    try {
      localStorage.setItem(`stage-key:${created.code}`, created.stage_key);
    } catch {}
  };

  if (room) {
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    const links = [
      { label: "Phones join here (the projector shows this as a QR)", href: `/r/${room.code}` },
      { label: "Projector: open on the big screen", href: `/r/${room.code}/room` },
      { label: "Stage: your console, keep it on your laptop", href: `/r/${room.code}/stage` },
    ];
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
        <h1 className="text-3xl font-black">{room.name} is ready</h1>
        <div className="rounded-xl border border-neutral-800 p-5">
          <p className="text-sm tracking-[0.3em] text-neutral-500">ROOM CODE</p>
          <p className="font-mono text-5xl font-black tracking-widest text-emerald-400">{room.code}</p>
        </div>
        <div className="rounded-xl border border-amber-500/50 p-5">
          <p className="text-sm tracking-[0.3em] text-amber-300">STAGE KEY · SHOWN ONCE</p>
          <p className="font-mono text-3xl">{room.stage_key}</p>
          <p className="mt-2 text-sm text-neutral-400">
            Postgres keeps only a SHA-256 hash of it, so it can&apos;t be shown again. Write it down, and keep it off the projector. This browser&apos;s stage is already filled in.
          </p>
        </div>
        <ul className="flex flex-col gap-3">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="block rounded-lg border border-neutral-800 p-4 hover:border-emerald-500">
                <p className="text-sm text-neutral-400">{l.label}</p>
                <p className="font-mono text-neutral-100">{origin}{l.href}</p>
              </a>
            </li>
          ))}
        </ul>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-6">
      <div>
        <p className="text-sm tracking-[0.3em] text-neutral-500">POSTGRES O&apos;CLOCK</p>
        <h1 className="text-4xl font-black tracking-tight">Host a room</h1>
        <p className="mt-2 text-neutral-400">
          You get a room code for the crowd and a stage key for you. Phones scan a QR code and become pixels. Postgres keeps the time.
        </p>
      </div>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && name.trim() && !busy && void create()}
        maxLength={60}
        placeholder="Room name, e.g. Supabase Builder Day"
        className="rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-3 text-lg"
      />
      <button
        disabled={!name.trim() || busy}
        onClick={create}
        className="rounded-lg bg-emerald-500 py-3 text-lg font-semibold text-black disabled:opacity-40"
      >
        {busy ? "Creating…" : "Create room"}
      </button>
      {error && <p className="text-red-400">{error}</p>}
    </main>
  );
}
