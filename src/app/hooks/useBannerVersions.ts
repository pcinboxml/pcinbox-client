"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fetchBannerVersions,
  freshBannerVersions,
  pcLevelBannerUrl,
  type BannerVersions,
  type PcLevel,
} from "@/app/lib/bannerVersions";

/**
 * `null` mientras llegan las versiones. Si tardan más de `timeoutMs`
 * devuelve `{}` para mostrar las URLs sin versión y no dejar el banner vacío.
 */
export default function useBannerVersions(timeoutMs = 1500): BannerVersions | null {
  const [versions, setVersions] = useState<BannerVersions | null>(freshBannerVersions);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      if (alive) setVersions((current) => current ?? {});
    }, timeoutMs);
    fetchBannerVersions().then((value) => {
      window.clearTimeout(timer);
      if (alive) setVersions(value);
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [timeoutMs]);

  return versions;
}

/** Imagen de cada nivel de PC Gamer; `null` mientras llegan las versiones. */
export function usePcLevelImages(): Record<PcLevel, string> | null {
  const versions = useBannerVersions();
  return useMemo(
    () =>
      versions
        ? {
            entrada: pcLevelBannerUrl("entrada", versions),
            intermedia: pcLevelBannerUrl("intermedia", versions),
            profesional: pcLevelBannerUrl("profesional", versions),
          }
        : null,
    [versions],
  );
}
