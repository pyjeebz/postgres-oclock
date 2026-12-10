import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase";

export type HostedRoom = { code: string; name: string };

/** Look a hosted room up by its code (server side). Null if it doesn't exist. */
export async function getRoom(raw: string): Promise<HostedRoom | null> {
  const code = raw.toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return null;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/room_info`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "content-type": "application/json" },
    body: JSON.stringify({ code }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as HostedRoom | null;
}

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? "https://postgres-oclock.vercel.app";
