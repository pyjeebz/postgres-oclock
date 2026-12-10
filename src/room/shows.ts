import { COLS, ROWS, type Spot } from "./layout";

export type Show = {
  id: number;
  name: string;
  params: Record<string, unknown>;
  starts_at: number; // ms on the Postgres clock
  duration: number;
};

export type Frame = { color: string; text?: string; sync?: boolean };

const hsl = (h: number, l: number) => `hsl(${h} 90% ${Math.max(0, Math.min(1, l)) * 60}%)`;
const num = (v: unknown, d: number) => (typeof v === "number" ? v : d);

// Where a spot sits as fractions of the room, 0..1 from the audience's left / the back.
export const xOf = (s: Spot) => (s.col + 0.5) / COLS;
export const yOf = (s: Spot) => (s.row + 0.5) / ROWS;

/**
 * The phones' maths: a pure function of the show, the phone's spot and the
 * shared Postgres time. Every phone runs it alone and they still agree.
 */
export function render(show: Show, spot: Spot, t: number): Frame | null {
  const e = t - show.starts_at; // ms into the show
  if (e < 0 || e > show.duration) return null;
  const hue = num(show.params.hue, 155);
  const fade = Math.min(1, e / 300, (show.duration - e) / 300);

  switch (show.name) {
    case "pulse": {
      // One smooth breath per second: a fade, never a strobe.
      const l = 0.5 - 0.5 * Math.cos((2 * Math.PI * e) / 1000);
      return { color: hsl(hue, l * fade) };
    }
    case "wave": {
      // A band sweeps left → right, once every 2 s, hue drifting each pass.
      const period = 2000;
      const front = (e % period) / period * 1.4 - 0.2;
      const d = front - xOf(spot);
      const l = Math.exp(-(d * d) / (2 * 0.12 * 0.12));
      return { color: hsl(hue + Math.floor(e / period) * 40, l * fade) };
    }
    case "ripple": {
      // Rings spread out from one zone, measured in seats.
      const from = Math.round(num(show.params.zone, Math.ceil((ROWS * COLS) / 2)));
      const r0 = Math.floor((from - 1) / COLS), c0 = (from - 1) % COLS;
      const dist = Math.hypot(spot.col - c0, spot.row - r0);
      const radius = ((e % 2500) / 2500) * (COLS + 1);
      const d = dist - radius;
      const l = Math.exp(-(d * d) / (2 * 0.7 * 0.7));
      return { color: hsl(hue + 40 * Math.floor(e / 2500), l * fade) };
    }
    case "countdown": {
      // 10 … 1, one gentle beat per second, then the whole room glows gold.
      const n = 10 - Math.floor(e / 1000);
      const beat = Math.exp(-(e % 1000) / 350);
      if (n <= 0) return { color: hsl(45, fade) };
      return { color: hsl(hue + (10 - n) * 20, 0.15 + 0.55 * beat), text: String(n) };
    }
    case "sync": {
      // The sync proof: every phone ticks on the same Postgres second.
      const ms = t % 1000;
      const l = 0.12 + 0.5 * Math.exp(-ms / 180);
      return { color: hsl(hue, l * fade), sync: true };
    }
    default:
      return null;
  }
}

/** The show that owns this moment (the latest one that has started). */
export function current(shows: Show[], t: number) {
  let best: Show | null = null;
  for (const s of shows) {
    if (s.starts_at <= t && t <= s.starts_at + s.duration && (!best || s.starts_at > best.starts_at)) best = s;
  }
  return best;
}
