import { connection } from "next/server";

// Which deploy is live right now (the public address always points at the newest).
export async function GET() {
  await connection();
  return Response.json(
    { id: process.env.VERCEL_DEPLOYMENT_ID ?? "dev" },
    { headers: { "cache-control": "no-store" } },
  );
}
