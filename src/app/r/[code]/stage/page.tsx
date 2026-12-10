import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getRoom } from "@/room/getRoom";
import { Stage } from "@/room/Stage";

async function HostedStage({ params }: { params: PageProps<"/r/[code]/stage">["params"] }) {
  const room = await getRoom((await params).code);
  if (!room) notFound();
  return <Stage code={room.code} title={`Stage · ${room.name}`} />;
}

export default function HostedStagePage({ params }: PageProps<"/r/[code]/stage">) {
  return (
    <Suspense>
      <HostedStage params={params} />
    </Suspense>
  );
}
