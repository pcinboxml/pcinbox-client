import { publicEnv } from "@/app/config/env";
import {
  getCategoryOgImageUrl,
  normalizeCategoryName,
} from "@/app/lib/categoryBanners";
import { getHomeOgImageUrl } from "@/app/lib/homeShareMetadata";

const API_BASE_URL = publicEnv.apiUrlProveedor;

export type CatalogCategory = {
  idCategorie: number;
  name: string;
  providerId?: number;
};

export async function getCategoriesServer(): Promise<CatalogCategory[]> {
  if (!API_BASE_URL) return [];

  try {
    const res = await fetch(`${API_BASE_URL}/getAllCategoriPrincipal`, {
      next: { revalidate: 300 },
    });

    if (!res.ok) return [];

    const json = await res.json();
    const list = json?.data?.data;
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function getCategoryById(
  categoryId: string | number | null | undefined,
): Promise<CatalogCategory | null> {
  const id = Number(categoryId);
  if (!Number.isFinite(id) || id <= 0) return null;

  const categories = await getCategoriesServer();
  return (
    categories.find((category) => Number(category.idCategorie) === id) ?? null
  );
}

export function getDefaultOgImageUrl(): string {
  return getHomeOgImageUrl();
}

export function resolveCategoryShareImage(
  categoryName: string | null | undefined,
): string {
  return getCategoryOgImageUrl(categoryName) ?? getDefaultOgImageUrl();
}

export function formatCategoryDisplayName(name: string): string {
  const cleaned = name.replace(/\s+/g, " ").trim();
  if (!cleaned) return "Categoría";

  if (normalizeCategoryName(cleaned) === "SOFTWARE") return "Software";

  const smallWords = new Set(["de", "y", "para", "la", "el", "los", "las", "del"]);

  return cleaned
    .toLowerCase()
    .split(" ")
    .map((word, index) => {
      if (index > 0 && smallWords.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}
