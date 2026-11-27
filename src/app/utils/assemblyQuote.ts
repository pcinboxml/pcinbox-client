import ProductI from "../interfaces/products/product.interface";
import { getSessionEmailFromToken } from "./deliveryQuoteBreakdown";

export type AssemblyCategoryRef = {
  idCategorie: number;
  name: string;
};

type ProductLike = Partial<ProductI> & {
  nameCategoria?: string | null;
  categoryName?: string | null;
  categories?: { name?: string | null } | null;
};

/** Categorías de catálogo requeridas para considerar PC completa (ensamble). */
const REQUIRED_ASSEMBLY_CATEGORIES: Array<{
  key: string;
  patterns: string[];
}> = [
  { key: "procesador", patterns: ["procesadores", "procesador"] },
  { key: "madre", patterns: ["tarjetas madre", "tarjeta madre"] },
  {
    key: "ram",
    patterns: ["memorias ram y flash", "memorias ram", "memoria ram"],
  },
  { key: "almacenamiento", patterns: ["almacenamiento"] },
  { key: "gabinete", patterns: ["gabinetes", "gabinete"] },
  { key: "fuente", patterns: ["fuentes de poder", "fuente de poder"] },
];

const normalizeCategoryName = (raw: string) =>
  String(raw || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const categoryMatches = (categoryName: string, patterns: string[]) => {
  const normalized = normalizeCategoryName(categoryName);
  if (!normalized) return false;
  return patterns.some(
    (pattern) =>
      normalized === pattern ||
      normalized.includes(pattern) ||
      pattern.includes(normalized),
  );
};

export function resolveProductCategoryName(
  product: ProductLike,
  categories: AssemblyCategoryRef[] = [],
): string {
  const direct =
    product.nameCategoria ||
    product.categoryName ||
    product.categories?.name ||
    "";
  if (direct) return String(direct);

  const categoryId = Number(product.categoryId);
  if (!Number.isFinite(categoryId) || categoryId <= 0) return "";

  const found = categories.find(
    (category) => Number(category.idCategorie) === categoryId,
  );
  return found?.name ? String(found.name) : "";
}

/**
 * True solo si hay al menos un producto de cada categoría requerida
 * (Procesador, Tarjeta Madre, Memoria RAM, Almacenamiento, Gabinete, Fuente).
 */
export function isCompletePcBuildForAssembly(
  products: ProductLike[] | ProductLike | null | undefined,
  categories: AssemblyCategoryRef[] = [],
): boolean {
  if (!products) return false;
  const productsArr = Array.isArray(products) ? products : [products];
  if (!productsArr.length) return false;

  const categoryNames = productsArr
    .map((product) => resolveProductCategoryName(product, categories))
    .filter(Boolean);

  if (!categoryNames.length) return false;

  return REQUIRED_ASSEMBLY_CATEGORIES.every(({ patterns }) =>
    categoryNames.some((name) => categoryMatches(name, patterns)),
  );
}

/** ¿Mostrar campo de ensamble? (cuenta autorizada + PC completa). */
export function needsAssemblyPassword(
  products: ProductI[] | ProductI | null | undefined,
  categories: AssemblyCategoryRef[] = [],
  assemblyAccountAuthorized = false,
): boolean {
  if (!products || !assemblyAccountAuthorized) return false;
  return isCompletePcBuildForAssembly(products, categories);
}

/** Verifica contraseña de ensamble en servidor (nunca viaja al bundle). */
export async function verifyAssemblyPassword(
  userPassword: string,
): Promise<boolean> {
  const email = getSessionEmailFromToken().trim().toLowerCase();
  if (!email || !userPassword) return false;
  try {
    const resp = await fetch("/api/assembly/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: userPassword }),
    });
    if (!resp.ok) return false;
    const json = await resp.json();
    return Boolean(json?.valid);
  } catch {
    return false;
  }
}
