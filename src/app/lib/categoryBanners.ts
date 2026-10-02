import { getSiteUrl } from "@/app/lib/getSiteUrl";

export type CategoryBanner = {
  /** Slug de carpeta en ImageKit (referencia / match) */
  folder: string;
  /** Nombre canónico de categoría (referencia) */
  name: string;
  /** Nombre de archivo dentro de la carpeta ImageKit */
  fileName: string;
  /** Variantes extra de nombre vistas en QA/PROD (opcionales) */
  aliases?: string[];
  /**
   * Asset en /public cuando no hay banner en ImageKit.
   * Ej: "/og-categories/video-y-accesorios.jpg"
   */
  publicPath?: string;
};

/**
 * Banners de portada por categoría (misma fuente que la UI de catálogo).
 * URLs estables (sin cache-bust) para Open Graph / crawlers.
 * Funciona aunque QA y PROD tengan distinto set / IDs de categorías:
 * el match es por nombre normalizado + aliases.
 */
export const CATEGORY_BANNERS: CategoryBanner[] = [
  {
    folder: "ALMACENAMIENTO",
    name: "ALMACENAMIENTO",
    fileName: "almacenamientos.png",
  },
  {
    folder: "AUDIO_Y_BOCINAS",
    name: "AUDIO Y BOCINAS",
    fileName: "audio.png",
    aliases: ["AUDIO Y BOCINAS", "AUDIOS Y BOCINAS"],
  },
  {
    folder: "REGULADORES,_NOBREAKS_Y_ENERGIA",
    name: "REGULADORES, NOBREAKS Y ENERGIA",
    fileName: "energia.png",
    aliases: [
      "REGULADORES,NOBREAKS Y ENERGIA",
      "REGULADORES, NOBREAKS Y ENERGÍA",
      "REGULADORES NOBREAKS Y ENERGIA",
    ],
  },
  {
    folder: "ENFRIAMIENTO",
    name: "ENFRIAMIENTO",
    fileName: "enfriamientos.png",
  },
  {
    folder: "FUENTES_DE_PODER",
    name: "FUENTES DE PODER",
    fileName: "fuentes de poder.png",
  },
  {
    folder: "GABINETES",
    name: "GABINETES",
    fileName: "gabinetes pc.png",
  },
  {
    folder: "LAPTOPS",
    name: "LAPTOPS",
    fileName: "laptops.png",
  },
  {
    folder: "MEMORIAS_RAM_Y_FLASH",
    name: "MEMORIAS RAM Y FLASH",
    fileName: "memoria ram.png",
    aliases: ["MEMORIA RAM Y FLASH", "MEMORIAS RAM", "RAM Y FLASH"],
  },
  {
    folder: "MONITORES_Y_ACCESORIOS_PARA_MONITOR",
    name: "MONITORES Y ACCESORIOS PARA MONITOR",
    fileName: "monitores.png",
    aliases: ["MONITORES", "MONITORES Y ACCESORIOS"],
  },
  {
    folder: "MOUSES_Y_ACCESORIOS_DE_MOUSE",
    name: "MOUSES Y ACCESORIOS DE MOUSE",
    fileName: "mouses.png",
    aliases: ["MOUSES", "MOUSE Y ACCESORIOS"],
  },
  {
    folder: "PROCESADORES",
    name: "PROCESADORES",
    fileName: "procesadores.png",
  },
  {
    folder: "REDES",
    name: "REDES",
    fileName: "redes.png",
  },
  {
    folder: "TARJETAS_DE_VIDEO",
    name: "TARJETAS DE VIDEO",
    fileName: "tarjetas de video.png",
    aliases: ["TARJETA DE VIDEO", "GPU", "TARJETAS GRAFICAS", "TARJETAS GRÁFICAS"],
  },
  {
    folder: "TARJETAS_MADRE",
    name: "TARJETAS MADRE",
    fileName: "tarjetas madre.png",
    aliases: ["TARJETA MADRE", "MOTHERBOARD", "MOTHERBOARDS"],
  },
  {
    folder: "TECLADOS",
    name: "TECLADOS",
    fileName: "teclados.png",
    aliases: ["TECLADO", "Teclados", "Teclado"],
  },
  {
    folder: "VENTILADORES",
    name: "VENTILADORES",
    fileName: "ventiladores.png",
    aliases: ["VENTILADOR", "Ventiladores", "Ventilador", "COOLERS", "COOLER"],
  },
];

function imageKitEnv(): "local" | "prod" {
  const label = process.env.NEXT_PUBLIC_NODE_ENV;
  if (label === "local" || label === "qa") return "local";
  return "prod";
}

/**
 * Clave comparable QA/PROD: sin tildes, puntuación ni espacios.
 * "REGULADORES, NOBREAKS Y ENERGÍA" ≡ "REGULADORES,NOBREAKS Y ENERGIA"
 */
export function normalizeCategoryName(name: string): string {
  return name
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "");
}

/** Absolute URL for a publicPath asset (OG / crawlers). */
function absolutePublicUrl(publicPath: string): string {
  if (publicPath.startsWith("http://") || publicPath.startsWith("https://")) {
    return publicPath;
  }
  const path = publicPath.startsWith("/") ? publicPath : `/${publicPath}`;
  return `${getSiteUrl()}${path}`;
}

/** Todas las claves con las que un banner puede matchear. */
export function getBannerMatchKeys(banner: CategoryBanner): string[] {
  const raw = [banner.name, banner.folder, ...(banner.aliases ?? [])];
  return [...new Set(raw.map(normalizeCategoryName).filter(Boolean))];
}

export function categoryNamesMatch(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  if (!a?.trim() || !b?.trim()) return false;
  return normalizeCategoryName(a) === normalizeCategoryName(b);
}

export function bannerMatchesCategoryName(
  banner:
    | CategoryBanner
    | { category?: string; name?: string; folder?: string; aliases?: string[] },
  categoryName: string | null | undefined,
): boolean {
  const found = findCategoryBanner(categoryName);
  if (!found) return false;

  const bannerFolder =
    ("folder" in banner && banner.folder) ||
    ("category" in banner && banner.category) ||
    "";
  const bannerName = banner.name ?? "";

  const foundKeys = new Set(getBannerMatchKeys(found));
  const candidateKeys = [bannerFolder, bannerName]
    .filter((value): value is string => Boolean(value?.trim()))
    .map((value) => normalizeCategoryName(value));

  return candidateKeys.some((key) => foundKeys.has(key));
}

export function buildCategoryBannerUrl(banner: CategoryBanner): string {
  if (banner.publicPath) {
    // En UI next/image acepta path relativo; en servidor/OG se absolutiza aparte
    return banner.publicPath.startsWith("http")
      ? banner.publicPath
      : banner.publicPath.startsWith("/")
        ? banner.publicPath
        : `/${banner.publicPath}`;
  }

  const env = imageKitEnv();
  const encodedFile = encodeURIComponent(banner.fileName);
  // La coma del folder debe ir literal: ImageKit 404 si se encodea como %2C
  return `https://ik.imagekit.io/pcinboxkit/${env}/banners_x_categoria/${banner.folder}/${encodedFile}`;
}

/**
 * URL OG para compartir: 1200x630 con letterbox (banner completo, nítido).
 * WhatsApp/Facebook prefieren este ratio para preview grande.
 */
export function buildCategoryOgImageUrl(banner: CategoryBanner): string {
  if (banner.publicPath) {
    return absolutePublicUrl(banner.publicPath);
  }

  const base = buildCategoryBannerUrl(banner);
  const transform = "w-1200,h-630,cm-pad_resize,bg-0B0B12,q-90";
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}tr=${transform}`;
}

export function findCategoryBanner(
  categoryName: string | null | undefined,
): CategoryBanner | undefined {
  if (!categoryName?.trim()) return undefined;

  const needle = normalizeCategoryName(categoryName);
  if (!needle) return undefined;

  return CATEGORY_BANNERS.find((banner) =>
    getBannerMatchKeys(banner).includes(needle),
  );
}

export function getCategoryBannerImageUrl(
  categoryName: string | null | undefined,
): string | undefined {
  const banner = findCategoryBanner(categoryName);
  return banner ? buildCategoryBannerUrl(banner) : undefined;
}

export function getCategoryOgImageUrl(
  categoryName: string | null | undefined,
): string | undefined {
  const banner = findCategoryBanner(categoryName);
  return banner ? buildCategoryOgImageUrl(banner) : undefined;
}

/** Lista para la UI (mismo shape que el state previo del hook). */
export function getCategoryBannersForUi(): {
  category: string;
  name: string;
  pathImg: string;
}[] {
  return CATEGORY_BANNERS.map((banner) => ({
    category: banner.folder,
    name: banner.name,
    pathImg: buildCategoryBannerUrl(banner),
  }));
}
