import { ZONES } from "@/room/layout";
import { Pixel } from "@/room/Pixel";

export function generateStaticParams() {
  return Array.from({ length: ZONES }, (_, i) => ({ n: String(i + 1) }));
}

export default async function ZonePage({ params }: PageProps<"/t/[n]">) {
  const { n } = await params;
  return <Pixel zone={Number(n) || 1} />;
}
