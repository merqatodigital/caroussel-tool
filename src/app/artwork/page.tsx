import { ArtworkLibrary } from "@/components/artwork/library";
import { listAssets } from "@/lib/services";

export const dynamic = "force-dynamic";
export const metadata = { title: "Artwork Library · MerQato Editorial Studio" };

export default async function ArtworkPage({ searchParams }: { searchParams: Promise<{ view?: string; tool?: string }> }) {
  const [assets, params] = await Promise.all([listAssets(), searchParams]);
  return <ArtworkLibrary initial={assets} first={params.view ? Number(params.view) : undefined} ink={params.tool === "ink"} />;
}
