"use client";

import { useEffect, useState } from "react";
import { roomApi } from "./api";

export type RoomState = {
  live: number;
  zones: Record<string, number>;
  sync: {
    n: number;
    err_median: number | null;
    err_p95: number | null;
    before_median: number | null;
    before_max: number | null;
    offset_spread: number | null;
  };
  shows: number;
  autoplay: { on: boolean; next_at: number | null };
};

export function useRoomState(code: string | null = null, every = 3000) {
  const [state, setState] = useState<RoomState | null>(null);
  useEffect(() => {
    const load = async () => {
      const { data } = await roomApi(code).state();
      if (data) setState(data as RoomState);
    };
    void load();
    const t = setInterval(load, every);
    return () => clearInterval(t);
  }, [code, every]);
  return state;
}
