import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getRoom } from "@/room/getRoom";
import { Pixel } from "@/room/Pixel";

async function HostedPixel({ params }: { params: PageProps<"/r/[code]/t/[n]">["params"] }) {
  const { code, n } = await params;
  const room = await getRoom(code);
  if (!room) notFound();
  return <Pixel zone={Number(n) || 1} code={room.code} roomName={room.name} />;
}

export default function HostedPixelPage({ params }: PageProps<"/r/[code]/t/[n]">) {
  return (
    <Suspense>
      <HostedPixel params={params} />
    </Suspense>
  );
}
