import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Suspense } from "react";
import { getRoom, siteUrl } from "@/room/getRoom";
import { Projector } from "@/room/Projector";

async function HostedProjector({ params }: { params: PageProps<"/r/[code]/room">["params"] }) {
  const room = await getRoom((await params).code);
  if (!room) notFound();
  const joinUrl = `${siteUrl()}/r/${room.code}`;
  const qr = await QRCode.toString(joinUrl, { type: "svg", margin: 0, width: 280 });
  return <Projector qr={qr} joinUrl={joinUrl} code={room.code} roomName={room.name} />;
}

export default function HostedRoomPage({ params }: PageProps<"/r/[code]/room">) {
  return (
    <Suspense>
      <HostedProjector params={params} />
    </Suspense>
  );
}
