"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { roomApi } from "./api";
import type { Show } from "./shows";

/** Shows heard from the conductor, kept in a ref so the render loop reads them without re-rendering. */
export function useShows(code: string | null = null) {
  const shows = useRef<Show[]>([]);

  useEffect(() => {
    const sb = supabase();
    const api = roomApi(code);
    const add = (s: Show) => {
      if (shows.current.some((x) => x.id === s.id)) return;
      shows.current = [...shows.current, s].slice(-20);
    };

    const catchUp = async () => {
      const { data } = await api.upcoming();
      (data as Show[] | null)?.forEach(add);
    };

    let channel: ReturnType<typeof sb.channel> | null = null;
    void (async () => {
      await sb.realtime.setAuth(); // private channel: RLS decides who may listen
      channel = sb
        .channel(api.topic, { config: { private: true } })
        .on("broadcast", { event: "show" }, ({ payload }) => add(payload as Show))
        .subscribe((status) => {
          if (status === "SUBSCRIBED") void catchUp();
        });
    })();
    void catchUp();
    const poll = setInterval(catchUp, 10_000);

    return () => {
      clearInterval(poll);
      if (channel) void sb.removeChannel(channel);
    };
  }, [code]);

  return shows;
}
