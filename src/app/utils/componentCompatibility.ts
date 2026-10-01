import ProductI from "../interfaces/products/product.interface";
import {
  extractDdrGenerations,
  extractMemoryFormFactors,
  isMemoryTypeProp,
  normalizeCaracteristicasRows,
} from "./memoryTypeFilters";

export type CatalogCategory = {
  idCategorie: number;
  name: string;
  providerId?: number;
};

export type CompatibilityReason = "ddr" | "formFactor";

export type DdrIncompatibility = {
  incompatible: true;
  message: string;
  reasons: CompatibilityReason[];
  candidateDdr: string[];
  conflictDdr: string[];
  conflictProduct: ProductI;
  candidateProduct: ProductI;
  candidateRole: "motherboard" | "ram";
  conflictRole: "motherboard" | "ram";
  motherboardName: string;
  ramName: string;
  motherboardDdr: string[];
  ramDdr: string[];
  motherboardForm: Array<"SODIMM" | "DIMM">;
  ramForm: Array<"SODIMM" | "DIMM">;
  motherboardProduct: ProductI;
  ramProduct: ProductI;
};

type ComponentRole = "motherboard" | "ram" | null;
type FormFactor = "SODIMM" | "DIMM";

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_./\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function categoryNameById(
  categoryId: unknown,
  categories: CatalogCategory[] | undefined,
): string {
  if (categoryId == null || categoryId === "") return "";
  const id = Number(categoryId);
  if (!Number.isFinite(id) || !categories?.length) return "";
  const match = categories.find((c) => Number(c.idCategorie) === id);
  return match?.name ?? "";
}

function resolveCategoryLabel(
  product: ProductI,
  categories?: CatalogCategory[],
): string {
  const fromCatalog = categoryNameById(product.categoryId, categories);
  if (fromCatalog) return fromCatalog;
  const nameCategoria = (product as ProductI & { nameCategoria?: string })
    .nameCategoria;
  return String(nameCategoria ?? "");
}

function isFlashLikeName(blob: string): boolean {
  return (
    blob.includes("usb") ||
    blob.includes("flash") ||
    blob.includes("pendrive") ||
    blob.includes("pen drive") ||
    blob.includes("micro sd") ||
    blob.includes("microsd") ||
    blob.includes("memoria usb") ||
    /(^|\s)sd(\s|$)/.test(blob) ||
    blob.includes("ssd") ||
    blob.includes("nvme") ||
    // "m.2" / "m 2" como unidad (evitar match dentro de "dimm 262")
    /(^|\s)m\.?\s*2(\s|$)/.test(blob) ||
    blob.includes("hdd")
  );
}

function isRamLikeName(blob: string): boolean {
  if (isFlashLikeName(blob)) return false;
  return (
    blob.includes("memoria ram") ||
    (blob.includes("memoria") && blob.includes("ram")) ||
    /(^|\s)ram(\s|$)/.test(blob) ||
    blob.includes("dimm") ||
    blob.includes("so dimm") ||
    blob.includes("sodimm") ||
    blob.includes("kit de memoria") ||
    blob.includes("memory kit") ||
    blob.includes("desktop memory") ||
    blob.includes("laptop memory")
  );
}

function isMotherboardLikeName(blob: string): boolean {
  return (
    blob.includes("tarjeta madre") ||
    blob.includes("placa base") ||
    blob.includes("motherboard") ||
    blob.includes("mainboard") ||
    blob.includes("mother board") ||
    (blob.includes("placa") && blob.includes("madre"))
  );
}

function productBlob(product: ProductI): string {
  return normalizeText(
    `${product.name ?? ""} ${product.description ?? ""} ${product.sku ?? ""}`,
  );
}

/** Placa desktop típica → espera DIMM (no SODIMM de laptop). */
function looksDesktopMotherboard(product: ProductI): boolean {
  const blob = productBlob(product);
  return (
    blob.includes("atx") ||
    blob.includes("matx") ||
    blob.includes("m atx") ||
    blob.includes("itx") ||
    blob.includes("lga") ||
    blob.includes("am4") ||
    blob.includes("am5") ||
    blob.includes("am3") ||
    blob.includes("socket") ||
    /\bb\d{3}\b/.test(blob) ||
    /\bx\d{3}\b/.test(blob) ||
    /\bh\d{3}\b/.test(blob) ||
    /\bz\d{3}\b/.test(blob)
  );
}

export function resolveComponentRole(
  product: ProductI,
  categories?: CatalogCategory[],
): ComponentRole {
  const category = normalizeText(resolveCategoryLabel(product, categories));
  const name = normalizeText(product.name);
  const desc = normalizeText(product.description);
  const blob = `${name} ${desc}`;

  if (category) {
    if (
      category.includes("tarjetas madre") ||
      category === "tarjetas madre" ||
      category.includes("motherboard") ||
      category.includes("motherboards") ||
      category.includes("placas base")
    ) {
      return "motherboard";
    }

    if (
      category.includes("memorias ram") ||
      category.includes("memoria ram") ||
      (category.includes("memorias") && category.includes("ram"))
    ) {
      if (
        isFlashLikeName(blob) &&
        !extractDdrGenerations(
          `${name} ${JSON.stringify(product.caracteristicas ?? "")}`,
        ).length
      ) {
        return null;
      }

      const ddr = collectProductDdrGenerations(product);
      if (ddr.length > 0 && !isFlashLikeName(blob)) return "ram";
      if (isRamLikeName(blob)) return "ram";
      return null;
    }
  }

  if (isMotherboardLikeName(name) || isMotherboardLikeName(blob)) {
    return "motherboard";
  }

  if (
    isRamLikeName(blob) ||
    (isRamLikeName(name) && extractDdrGenerations(product.name).length > 0)
  ) {
    return "ram";
  }

  return null;
}

function collectDdrFromCaracteristicas(caracteristicas: unknown): string[] {
  const rows = normalizeCaracteristicasRows(caracteristicas);
  if (!rows.length) return [];

  const found = new Set<string>();

  for (const row of rows) {
    if (!isMemoryTypeProp(row.prop)) continue;
    for (const ddr of extractDdrGenerations(row.value)) {
      found.add(ddr);
    }
  }
  if (found.size > 0) return [...found];

  for (const row of rows) {
    for (const ddr of extractDdrGenerations(
      `${row.prop ?? ""} ${row.value ?? ""}`,
    )) {
      found.add(ddr);
    }
  }
  return [...found];
}

export function collectProductDdrGenerations(product: ProductI): string[] {
  const found = new Set<string>();

  for (const ddr of collectDdrFromCaracteristicas(product.caracteristicas)) {
    found.add(ddr);
  }

  const text = `${product.name ?? ""} ${product.description ?? ""}`;
  for (const ddr of extractDdrGenerations(text)) {
    found.add(ddr);
  }

  if (product.sku) {
    for (const ddr of extractDdrGenerations(product.sku)) {
      found.add(ddr);
    }
  }

  return [...found].sort((a, b) => a.localeCompare(b));
}

function collectFormFromCaracteristicas(caracteristicas: unknown): FormFactor[] {
  const rows = normalizeCaracteristicasRows(caracteristicas);
  const found = new Set<FormFactor>();
  for (const row of rows) {
    for (const form of extractMemoryFormFactors(
      `${row.prop ?? ""} ${row.value ?? ""}`,
    )) {
      found.add(form);
    }
  }
  return [...found];
}

export function collectProductFormFactors(
  product: ProductI,
  role: ComponentRole,
): FormFactor[] {
  const found = new Set<FormFactor>();

  for (const form of collectFormFromCaracteristicas(product.caracteristicas)) {
    found.add(form);
  }

  const text = `${product.name ?? ""} ${product.description ?? ""} ${product.sku ?? ""}`;
  for (const form of extractMemoryFormFactors(text)) {
    found.add(form);
  }

  if (
    found.size === 0 &&
    role === "motherboard" &&
    looksDesktopMotherboard(product)
  ) {
    found.add("DIMM");
  }

  return [...found];
}

function setsIntersect(a: string[], b: string[]): boolean {
  if (!a.length || !b.length) return false;
  const setB = new Set(b.map((x) => x.toUpperCase()));
  return a.some((x) => setB.has(x.toUpperCase()));
}

function formatList(items: string[]): string {
  return items.length ? items.join(" / ") : "desconocido";
}

function productLabel(product: ProductI): string {
  const name = String(product.name ?? "").trim();
  return name || `Producto #${product.idProduct}`;
}

function buildConflict(
  candidate: ProductI,
  item: ProductI,
  candidateRole: "motherboard" | "ram",
  reasons: CompatibilityReason[],
  madre: { product: ProductI; ddr: string[]; form: FormFactor[] },
  ram: { product: ProductI; ddr: string[]; form: FormFactor[] },
): DdrIncompatibility {
  const motherboardName = productLabel(madre.product);
  const ramName = productLabel(ram.product);
  const parts: string[] = [];

  if (reasons.includes("ddr")) {
    parts.push(`memoria ${formatList(madre.ddr)} vs ${formatList(ram.ddr)}`);
  }
  if (reasons.includes("formFactor")) {
    parts.push(`formato ${formatList(madre.form)} vs ${formatList(ram.form)}`);
  }

  const detail = parts.length ? ` (${parts.join("; ")})` : "";
  const message =
    `La tarjeta madre "${motherboardName}" no es compatible con la memoria RAM "${ramName}"${detail}. ` +
    `¿Deseas agregarlo de todos modos?`;

  return {
    incompatible: true,
    message,
    reasons,
    candidateDdr: candidateRole === "motherboard" ? madre.ddr : ram.ddr,
    conflictDdr: candidateRole === "motherboard" ? ram.ddr : madre.ddr,
    conflictProduct: item,
    candidateProduct: candidate,
    candidateRole,
    conflictRole: candidateRole === "motherboard" ? "ram" : "motherboard",
    motherboardName,
    ramName,
    motherboardDdr: madre.ddr,
    ramDdr: ram.ddr,
    motherboardForm: madre.form,
    ramForm: ram.form,
    motherboardProduct: madre.product,
    ramProduct: ram.product,
  };
}

/**
 * Compara el producto candidato contra el carrito (orden indiferente).
 * Alerta si hay conflicto demostrado de DDR y/o form factor (DIMM vs SODIMM).
 */
export function findDdrIncompatibility(
  candidate: ProductI,
  cartItems: ProductI[] | null | undefined,
  categories?: CatalogCategory[],
): DdrIncompatibility | null {
  const cart = Array.isArray(cartItems) ? cartItems : [];
  if (!cart.length) return null;

  const candidateRole = resolveComponentRole(candidate, categories);
  if (!candidateRole) return null;

  const candidateDdr = collectProductDdrGenerations(candidate);
  const candidateForm = collectProductFormFactors(candidate, candidateRole);

  if (!candidateDdr.length && !candidateForm.length) return null;

  const oppositeRole: ComponentRole =
    candidateRole === "motherboard" ? "ram" : "motherboard";

  for (const item of cart) {
    if (
      String(item.idProduct) === String(candidate.idProduct) &&
      Number(item.storeId ?? 0) === Number(candidate.storeId ?? 0)
    ) {
      continue;
    }

    const itemRole = resolveComponentRole(item, categories);
    if (itemRole !== oppositeRole) continue;

    const itemDdr = collectProductDdrGenerations(item);
    const itemForm = collectProductFormFactors(item, itemRole);

    const reasons: CompatibilityReason[] = [];

    if (
      candidateDdr.length &&
      itemDdr.length &&
      !setsIntersect(candidateDdr, itemDdr)
    ) {
      reasons.push("ddr");
    }

    if (
      candidateForm.length &&
      itemForm.length &&
      !setsIntersect(candidateForm, itemForm)
    ) {
      reasons.push("formFactor");
    }

    if (!reasons.length) continue;

    const madre =
      candidateRole === "motherboard"
        ? { product: candidate, ddr: candidateDdr, form: candidateForm }
        : { product: item, ddr: itemDdr, form: itemForm };
    const ram =
      candidateRole === "ram"
        ? { product: candidate, ddr: candidateDdr, form: candidateForm }
        : { product: item, ddr: itemDdr, form: itemForm };

    return buildConflict(candidate, item, candidateRole, reasons, madre, ram);
  }

  return null;
}
