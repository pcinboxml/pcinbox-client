import ProductI from "../interfaces/products/product.interface";
import { sanitizeErrorMessage } from "./errorSanitizer";

export type StockShortageIssue = {
  sku: string;
  warehouseId: string;
  available: number;
  requested: number;
};

export type StockShortageRow = StockShortageIssue & {
  product?: ProductI;
  imageUrl: string | null;
  displayName: string;
};

const ISSUE_RE =
  /([A-Za-z0-9][A-Za-z0-9._-]*)\s*\(\s*almac[eé]n\s*(\d+)\s*\)\s*:\s*existencia\s*(\d+)\s*,\s*solicitado\s*(\d+)/gi;

export function isStockShortageMessage(message: string | null | undefined): boolean {
  if (!message) return false;
  return /stock[\s\S]*insuficiente|existencia\s*\d+[\s\S]*solicitado\s*\d+/i.test(
    message,
  );
}

export function parseStockShortageIssues(
  message: string | null | undefined,
): StockShortageIssue[] {
  if (!message) return [];
  const text = sanitizeErrorMessage(message);
  const issues: StockShortageIssue[] = [];
  ISSUE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ISSUE_RE.exec(text)) !== null) {
    issues.push({
      sku: match[1],
      warehouseId: match[2],
      available: Number(match[3]),
      requested: Number(match[4]),
    });
  }
  return issues;
}

export function resolveProductImageUrl(
  product: ProductI | null | undefined,
): string | null {
  if (!product) return null;
  const raw =
    (product as any).imageUrl ??
    (product as any).image_url ??
    (product as any).imageUrls;
  if (Array.isArray(raw) && typeof raw[0] === "string" && raw[0]) return raw[0];
  if (typeof raw === "string" && raw) return raw;
  return null;
}

function productMatchesSku(product: ProductI, sku: string): boolean {
  const target = sku.trim().toUpperCase();
  if (!target) return false;
  const candidates = [
    product.sku,
    (product as any).idProductExt,
    (product as any).upc,
  ];
  return candidates.some(
    (value) => value != null && String(value).trim().toUpperCase() === target,
  );
}

export function buildStockShortageRows(
  message: string,
  products: ProductI[] | null | undefined,
): StockShortageRow[] {
  const issues = parseStockShortageIssues(message);
  const list = products ?? [];

  if (issues.length === 0) {
    return [];
  }

  return issues.map((issue) => {
    const product = list.find((item) => productMatchesSku(item, issue.sku));
    return {
      ...issue,
      product,
      imageUrl: resolveProductImageUrl(product),
      displayName: product?.name?.trim() || issue.sku,
    };
  });
}
