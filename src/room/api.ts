import { supabase } from "@/lib/supabase";

/**
 * One door into the database per room. `code` is a hosted room's code, or
 * null for the original room (channel room:stage and its own functions).
 */
export function roomApi(code: string | null) {
  const rpc = (fn: string, args: Record<string, unknown> = {}) =>
    supabase().rpc(code ? `room_${fn}` : fn, code ? { code, ...args } : args);
  return {
    code,
    topic: code ? `room:${code}` : "room:stage",
    base: code ? `/r/${code}` : "",
    stageKeyStorage: code ? `stage-key:${code}` : "stage-key",
    upcoming: () => (code ? rpc("upcoming") : supabase().rpc("upcoming_shows")),
    hello: (args: Record<string, unknown>) => rpc("hello", args),
    state: () => (code ? rpc("room_state") : supabase().rpc("room_state")),
    play: (key: string, name: string, params: Record<string, unknown>, lead_ms: number) =>
      rpc("play", { key, name, params, lead_ms }),
    playSet: (key: string) => (code ? rpc("play_full_set", { key }) : supabase().rpc("play_set", { key })),
    setAutoplay: (key: string, enabled: boolean, every_min: number) =>
      rpc("set_autoplay", { key, enabled, every_min }),
    autoplayStatus: () => rpc("autoplay_status"),
  };
}

export type RoomApi = ReturnType<typeof roomApi>;
