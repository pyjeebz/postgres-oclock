"use client";

import { useEffect, useState } from "react";
import { roomApi } from "./api";

const SHOWS: { name: string; label: string; params?: Record<string, unknown> }[] = [
  { name: "wave", label: "Wave" },
  { name: "pulse", label: "Pulse" },
  { name: "sync", label: "Sync proof" },
  { name: "ripple", label: "Ripple" },
  { name: "countdown", label: "Countdown" },
  { name: "spell", label: "Spell SUPABASE", params: { word: "supabase" } },
  { name: "spell", label: "Spell SELECT * FROM crowd;", params: { word: "crowd" } },
];

export function Stage({ code = null, title = "Stage" }: { code?: string | null; title?: string }) {
  const api = roomApi(code);
  const [key, setKey] = useState("");
  const [lead, setLead] = useState(3);
  const [log, setLog] = useState<string[]>([]);
  const [auto, setAuto] = useState<{ autoplay: boolean; every_min: number } | null>(null);

  useEffect(() => {
    const load = () => void roomApi(code).autoplayStatus().then(({ data }) => setAuto(data));
    load();
    const t = setInterval(load, 5000); // other stage tabs and Cron change it too
    return () => clearInterval(t);
  }, [code]);

  const toggleAuto = async (enabled: boolean, every = auto?.every_min ?? 3) => {
    const { data, error } = await api.setAutoplay(key, enabled, every);
    if (error) setLog((l) => [`✗ autoplay: ${error.message}`, ...l].slice(0, 8));
    else setAuto(data);
  };

  const playSet = async () => {
    const { error } = await api.playSet(key);
    setLog((l) => [error ? `✗ set: ${error.message}` : "▶ full set", ...l].slice(0, 8));
  };

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration
      setKey(localStorage.getItem(roomApi(code).stageKeyStorage) ?? "");
    } catch {}
  }, [code]);

  const saveKey = (k: string) => {
    setKey(k);
    try {
      localStorage.setItem(api.stageKeyStorage, k);
    } catch {}
  };

  const play = async (name: string, params: Record<string, unknown> = {}) => {
    const { data, error } = await api.play(key, name, params, lead * 1000);
    setLog((l) => [error ? `✗ ${name}: ${error.message}` : `▶ ${name} #${data.id} in ${lead}s`, ...l].slice(0, 8));
  };

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">{title}</h1>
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
            key={s.label}
            onClick={() => play(s.name, s.params)}
            className="rounded-lg bg-emerald-500 px-4 py-6 text-lg font-semibold text-black active:bg-emerald-400"
          >
            {s.label}
          </button>
        ))}
      </div>
      <section className="flex flex-col gap-3 rounded-lg border border-neutral-800 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold">Autoplay (pg_cron)</p>
            <p className="text-sm text-neutral-400">Postgres plays the set every {auto?.every_min ?? 3} min. Pauses 90 s after you press a show.</p>
          </div>
          <button
            onClick={() => toggleAuto(!auto?.autoplay)}
            className={`rounded-full px-5 py-2 font-semibold ${auto?.autoplay ? "bg-emerald-500 text-black" : "bg-neutral-800 text-neutral-300"}`}
          >
            {auto?.autoplay ? "ON" : "OFF"}
          </button>
        </div>
        <label className="flex items-center gap-3 text-sm text-neutral-400">
          Every
          {[1, 2, 3, 5].map((m) => (
            <button
              key={m}
              onClick={() => toggleAuto(auto?.autoplay ?? false, m)}
              className={`rounded px-3 py-1 font-mono ${auto?.every_min === m ? "bg-neutral-200 text-black" : "bg-neutral-800"}`}
            >
              {m}m
            </button>
          ))}
        </label>
        <button onClick={playSet} className="rounded-lg border border-emerald-500 py-3 font-semibold text-emerald-300">
          Play the full set now
        </button>
      </section>
      <ul className="font-mono text-sm text-neutral-400">
        {log.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </main>
  );
}
