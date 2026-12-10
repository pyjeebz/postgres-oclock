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
    case "spell": {
      const cell = spellCells(spellLines(show)).cells.get(spot.zone);
      // Zones without a letter frame the word with a slow, dim glow, so they're visibly in the show.
      if (!cell) return { color: hsl(hue + 180, (0.1 + 0.05 * Math.sin(e / 600)) * fade) };
      if (e < cell.i * SPELL_STEP) return { color: "#000" };
      const since = e - cell.i * SPELL_STEP;
      const pop = Math.exp(-since / 400); // a soft glow as the letter lands
      return { color: hsl(hue + cell.i * 25, (0.75 + 0.25 * pop) * fade), text: cell.ch };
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

export const SPELL_STEP = 450; // ms between letters
export const WORDS: Record<string, string[]> = {
  supabase: ["SUPA", "BASE"],
  crowd: ["SELECT", "* FROM", "CROWD;"],
};

export const spellLines = (show: Show) => WORDS[String(show.params.word)] ?? WORDS.supabase;

/**
 * Which zone holds which letter. The word is read from the stage, looking at
 * the audience: the back row is the first line, and each line runs from the
 * audience's right (col COLS-1) to their left, so it's mirrored for them.
 */
export function spellCells(lines: string[]) {
  const cells = new Map<number, { ch: string; i: number }>();
  let i = 0;
  lines.slice(0, ROWS).forEach((line, row) => {
    const start = Math.floor((COLS - line.length) / 2);
    [...line].forEach((ch, j) => {
      if (ch === " ") return;
      const col = COLS - 1 - (start + j);
      cells.set(row * COLS + col + 1, { ch, i: i++ });
    });
  });
  return { cells, count: i };
}

/** The show that owns this moment (the latest one that has started). */
export function current(shows: Show[], t: number) {
  let best: Show | null = null;
  for (const s of shows) {
    if (s.starts_at <= t && t <= s.starts_at + s.duration && (!best || s.starts_at > best.starts_at)) best = s;
  }
  return best;
}
