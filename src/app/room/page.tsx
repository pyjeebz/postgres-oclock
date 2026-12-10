import QRCode from "qrcode";
import { Projector } from "@/room/Projector";

export const metadata = { title: "Room · Postgres O'Clock" };

export default async function RoomPage() {
  const joinUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://postgres-oclock.vercel.app";
  const qr = await QRCode.toString(joinUrl, { type: "svg", margin: 0, width: 280 });
  return <Projector qr={qr} joinUrl={joinUrl} />;
}
