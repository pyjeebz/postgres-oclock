import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase";

// NTP-style sync against Postgres. Each sample: note local time t0, ask
// Postgres for its clock, note t1. Postgres read its clock somewhere in
// between, so the best guess is the midpoint, wrong by at most rtt / 2.
// The fastest round trip gives the tightest bound, so keep that one.

const SAMPLES = 12;
const RESYNC_MS = 20_000;

export type ClockState = { offset: number; err: number; firstErr: number; firstOffset: number; synced: boolean };

const local = () => performance.timeOrigin + performance.now();

async function sample() {
  const t0 = local();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/now_ms`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "content-type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  const server = Number(await res.json());
  const t1 = local();
  return { offset: server - (t0 + t1) / 2, rtt: t1 - t0 };
}

export class ServerClock {
  state: ClockState = { offset: 0, err: Infinity, firstErr: NaN, firstOffset: NaN, synced: false };
  private listeners = new Set<(s: ClockState) => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  start() {
    void this.sync();
    return () => clearTimeout(this.timer);
  }

  /** Server time in ms since the epoch. */
  now() {
    return local() + this.state.offset;
  }

  subscribe(fn: (s: ClockState) => void) {
    this.listeners.add(fn);
    fn(this.state);
    return () => void this.listeners.delete(fn);
  }

  private async sync() {
    try {
      let best: { offset: number; rtt: number } | null = null;
      for (let i = 0; i < SAMPLES; i++) {
        const s = await sample();
        if (!best || s.rtt < best.rtt) best = s;
      }
      if (best) {
        const first = !this.state.synced;
        // Before sync the phone trusts its own clock: its error is how far off that was.
        this.state = {
          offset: best.offset,
          err: best.rtt / 2,
          firstOffset: first ? best.offset : this.state.firstOffset,
          firstErr: first ? Math.abs(best.offset) : this.state.firstErr,
          synced: true,
        };
        this.listeners.forEach((fn) => fn(this.state));
      }
    } catch {
      // offline for a moment: keep the last offset and try again
    }
    this.timer = setTimeout(() => void this.sync(), RESYNC_MS);
  }
}

let shared: ServerClock | null = null;
export function serverClock() {
  if (!shared) {
    shared = new ServerClock();
    shared.start();
  }
  return shared;
}
