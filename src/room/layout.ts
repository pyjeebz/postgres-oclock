// The room's grid. Must match public.room_tables (zone n → row, col).
export const ROWS = 3;
export const COLS = 7;
export const ZONES = ROWS * COLS;

export type Spot = { zone: number; row: number; col: number };

export function spotOf(zone: number): Spot {
  const z = Math.min(Math.max(zone, 1), ZONES);
  return { zone: z, row: Math.floor((z - 1) / COLS), col: (z - 1) % COLS };
}

export const ALL_SPOTS: Spot[] = Array.from({ length: ZONES }, (_, i) => spotOf(i + 1));
