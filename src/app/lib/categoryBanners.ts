export type CategoryBanner = {
  /** Slug de carpeta en ImageKit */
  folder: string;
  /** Nombre de categoría tal como viene del API (match UI) */
  name: string;
  /** Nombre de archivo dentro de la carpeta ImageKit */
  fileName: string;
};

/**
 * Banners de portada por categoría (misma fuente que la UI de catálogo).
 * URLs estables (sin cache-bust) para Open Graph / crawlers.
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
  },
  {
    folder: "REGULADORES,_NOBREAKS_Y_ENERGIA",
    name: "REGULADORES,NOBREAKS Y ENERGIA",
    fileName: "energia.png",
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
  },
  {
    folder: "MONITORES_Y_ACCESORIOS_PARA_MONITOR",
    name: "MONITORES Y ACCESORIOS PARA MONITOR",
    fileName: "monitores.png",
  },
  {
    folder: "MOUSES_Y_ACCESORIOS_DE_MOUSE",
    name: "MOUSES Y ACCESORIOS DE MOUSE",
    fileName: "mouses.png",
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
  },
  {
    folder: "TARJETAS_MADRE",
    name: "TARJETAS MADRE",
    fileName: "tarjetas madre.png",
  },
  {
    folder: "TECLADOS",
    name: "TECLADOS",
    fileName: "teclados.png",
  },
  {
    folder: "VENTILADORES",
    name: "VENTILADORES",
    fileName: "ventiladores.png",
  },
];

function imageKitEnv(): "local" | "prod" {
  const label = process.env.NEXT_PUBLIC_NODE_ENV;
  if (label === "local" || label === "qa") return "local";
  return "prod";
}

/** Normaliza nombre de categoría para comparar (mayúsculas, espacios, comas). */
export function normalizeCategoryName(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ")
    .replace(/,\s*/g, ",");
}

export function buildCategoryBannerUrl(banner: CategoryBanner): string {
  const env = imageKitEnv();
  const encodedFile = encodeURIComponent(banner.fileName);
  return `https://ik.imagekit.io/pcinboxkit/${env}/banners_x_categoria/${banner.folder}/${encodedFile}`;
}

/**
 * URL OG para compartir: 1200x630 con letterbox (banner completo, nítido).
 * WhatsApp/Facebook prefieren este ratio para preview grande.
 */
export function buildCategoryOgImageUrl(banner: CategoryBanner): string {
  const base = buildCategoryBannerUrl(banner);
  const transform = "w-1200,h-630,cm-pad_resize,bg-0B0B12,q-90";
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}tr=${transform}`;
}

export function findCategoryBanner(
  categoryName: string | null | undefined,
): CategoryBanner | undefined {
  if (!categoryName?.trim()) return undefined;

  const normalized = normalizeCategoryName(categoryName);

  return CATEGORY_BANNERS.find(
    (banner) => normalizeCategoryName(banner.name) === normalized,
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
