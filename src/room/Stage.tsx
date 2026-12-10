"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const SHOWS = [
  { name: "wave", label: "Wave" },
  { name: "pulse", label: "Pulse" },
];

export function Stage() {
  const [key, setKey] = useState("");
  const [lead, setLead] = useState(3);
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
      setKey(localStorage.getItem("stage-key") ?? "");
    } catch {}
  }, []);

  const saveKey = (k: string) => {
    setKey(k);
    try {
      localStorage.setItem("stage-key", k);
    } catch {}
  };

  const play = async (name: string, params: Record<string, unknown> = {}) => {
    const { data, error } = await supabase().rpc("play", { key, name, params, lead_ms: lead * 1000 });
    setLog((l) => [error ? `✗ ${name}: ${error.message}` : `▶ ${name} #${data.id} in ${lead}s`, ...l].slice(0, 8));
  };

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">Stage</h1>
      <label className="flex flex-col gap-1 text-sm text-neutral-400">
        Stage key
        <input
          type="password"
          value={key}
          onChange={(e) => saveKey(e.target.value)}
          className="rounded border border-neutral-700 bg-neutral-900 px-3 py-2 font-mono text-neutral-100"
        />
      </label>
      <label className="flex items-center gap-3 text-sm text-neutral-400">
        Lead time
        <input type="range" min={2} max={25} value={lead} onChange={(e) => setLead(Number(e.target.value))} />
        <span className="font-mono text-neutral-100">{lead}s</span>
      </label>
      <div className="grid grid-cols-2 gap-3">
        {SHOWS.map((s) => (
          <button
            key={s.name}
            onClick={() => play(s.name)}
            className="rounded-lg bg-emerald-500 px-4 py-6 text-lg font-semibold text-black active:bg-emerald-400"
          >
            {s.label}
          </button>
        ))}
      </div>
      <ul className="font-mono text-sm text-neutral-400">
        {log.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </main>
  );
}
