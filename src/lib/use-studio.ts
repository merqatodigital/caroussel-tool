"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AssetView } from "@/lib/types";
import { getJSON, messageOf } from "@/lib/artwork-client";

type Snapshot = { assets: AssetView[]; logoUrl: string | null };
export type StudioData = Snapshot & {
  assetKinds: Record<number, string>;
  refresh: () => Promise<void>;
  loaded: boolean;
  error: string;
};

async function loadStudio(signal?: AbortSignal): Promise<Snapshot> {
  const [library, settings] = await Promise.all([
    getJSON<{ assets: AssetView[] }>("/api/assets", { signal }),
    getJSON<{ brand: { logoAssetId: number | null } }>("/api/settings", { signal }),
  ]);
  const logoId = settings.brand.logoAssetId;
  return { assets: library.assets, logoUrl: logoId ? `/api/assets/${logoId}` : null };
}

export function useStudio(): StudioData {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const receive = useCallback((data: Snapshot) => { setSnapshot(data); setError(""); }, []);
  const refresh = useCallback(() => loadStudio().then(receive), [receive]);

  useEffect(() => {
    const controller = new AbortController();
    const sync = () => {
      loadStudio(controller.signal).then(receive).catch((e) => {
        if (!controller.signal.aborted) setError(messageOf(e));
      });
    };
    sync();
    // An editor may stay open while another tab imports new artwork.
    window.addEventListener("focus", sync);
    return () => { controller.abort(); window.removeEventListener("focus", sync); };
  }, [receive]);

  const assetKinds = useMemo(() => Object.fromEntries((snapshot?.assets ?? []).map((a) => [a.id, a.kind])), [snapshot]);
  return { assets: snapshot?.assets ?? [], assetKinds, logoUrl: snapshot?.logoUrl ?? null, refresh, loaded: !!snapshot, error };
}
