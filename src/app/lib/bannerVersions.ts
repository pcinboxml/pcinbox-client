import { publicEnv } from "@/app/config/env";
import { imageKitEnv } from "@/app/lib/imageKit";

/** Versión vigente de cada banner, la publica server-proveedores al subir uno desde el admin. */
export type BannerVersions = Record<string, string>;

export type PcLevel = "entrada" | "intermedia" | "profesional";

const CACHE_MS = 60_000;

let cached: { at: number; promise: Promise<BannerVersions> } | null = null;
let lastResolved: { at: number; value: BannerVersions } | null = null;

export const bannerKey = {
  principal: (slot: number) => `principal:${slot}`,
  categoria: (folder: string) => `categoria:${folder}`,
  nivel: (level: PcLevel) => `nivel:${level}`,
  armaTuPc: "promo:armaTuPc",
  armaTuPcExt: "promo:armaTuPc:ext",
};

const ARMA_TU_PC_FALLBACK = "/arma-tu-pc-gamer.gif";

const PC_LEVEL_FALLBACK: Record<PcLevel, string> = {
  entrada: "/PC_Gamer_de_Entrada.png",
  intermedia: "/PC_Gamer_Intermedia.png",
  profesional: "/PC_Gamer_Profesional.png",
};

export function freshBannerVersions(): BannerVersions | null {
  if (!lastResolved || Date.now() - lastResolved.at >= CACHE_MS) return null;
  return lastResolved.value;
}

export function fetchBannerVersions(): Promise<BannerVersions> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.promise;
  const at = Date.now();
  const promise = fetch(`${publicEnv.apiUrlProveedor}/banners/versions`, { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : null))
    .then((body): BannerVersions => {
      const data = body?.data;
      return data && typeof data === "object" ? (data as BannerVersions) : {};
    })
    .catch((): BannerVersions => ({}))
    .then((value) => {
      lastResolved = { at, value };
      return value;
    });
  cached = { at, promise };
  return promise;
}

export function withBannerVersion(url: string, version: string | undefined): string {
  if (!version) return url;
  return `${url}${url.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}`;
}

/** Banner del nivel en ImageKit si ya se subió desde el admin; si no, la imagen incluida en la app. */
export function pcLevelBannerUrl(level: PcLevel, versions: BannerVersions): string {
  const version = versions[bannerKey.nivel(level)];
  if (!version) return PC_LEVEL_FALLBACK[level];
  return withBannerVersion(
    `https://ik.imagekit.io/pcinboxkit/${imageKitEnv()}/niveles-pc-gamer/${level}.png`,
    version,
  );
}

/** Banner "Arma tu PC Gamer" de /principal; si nunca se subió desde el admin, el GIF incluido en la app. */
export function armaTuPcBannerUrl(versions: BannerVersions): string {
  const version = versions[bannerKey.armaTuPc];
  const ext = versions[bannerKey.armaTuPcExt];
  if (!version || (ext !== "gif" && ext !== "png")) return ARMA_TU_PC_FALLBACK;
  return withBannerVersion(
    `https://ik.imagekit.io/pcinboxkit/${imageKitEnv()}/arma-tu-pc/arma-tu-pc-gamer.${ext}`,
    version,
  );
}
