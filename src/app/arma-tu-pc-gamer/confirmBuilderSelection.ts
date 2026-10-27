import ProductI from "@/app/interfaces/products/product.interface";
import { resolveProductMaxStock } from "@/app/utils/cartLineHelpers";
import { firstBuildIssue } from "./builderFit";
import type { CatalogSnapshot } from "./builderCatalogCache";
import { BUILDER_STEPS, productMatchesStep } from "./builderSteps";

const NIVELES = new Set(["entrada", "intermedia", "profesional"]);

export type ConfirmPieceInput = {
  stepId: string;
  idProduct: number;
  quantity: number;
  storeId: number | null;
};

export type ConfirmedBuilderPiece = {
  stepId: string;
  product: ProductI;
};

export type ConfirmBuilderResult =
  | { ok: true; pieces: ConfirmedBuilderPiece[] }
  | { ok: false; stepId: string; message: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function storeBelongs(product: ProductI, storeId: number): boolean {
  return (product.product_stock ?? []).some(
    (row) =>
      Number(row.branchId) === storeId || Number(row.branches?.idBranche) === storeId,
  );
}

/** Solo identifica la pieza. Precio, nombre y ficha salen del catálogo. */
export function parseConfirmBody(body: unknown): { nivel: string; pieces: ConfirmPieceInput[] } | null {
  const record = asRecord(body);
  if (!record) return null;
  const nivel = String(record.nivel ?? "").trim();
  if (!NIVELES.has(nivel)) return null;
  if (!Array.isArray(record.pieces) || record.pieces.length > BUILDER_STEPS.length) return null;

  const pieces: ConfirmPieceInput[] = [];
  for (const item of record.pieces) {
    const row = asRecord(item);
    if (!row) return null;
    const stepId = String(row.stepId ?? "").trim();
    if (!BUILDER_STEPS.some((step) => step.id === stepId)) return null;
    const idProduct = Number(row.idProduct);
    if (!Number.isFinite(idProduct) || idProduct <= 0) return null;
    const quantity = Math.max(1, Math.floor(Number(row.quantity) || 1));
    const storeRaw = row.storeId;
    const storeId =
      storeRaw == null || storeRaw === ""
        ? null
        : Number(storeRaw);
    if (storeId != null && (!Number.isFinite(storeId) || storeId <= 0)) return null;
    pieces.push({ stepId, idProduct, quantity, storeId });
  }
  return { nivel, pieces };
}

export function confirmBuilderSelection(
  snapshot: CatalogSnapshot,
  nivel: string,
  pieces: ConfirmPieceInput[],
): ConfirmBuilderResult {
  const seenSteps = new Set<string>();
  const seenProducts = new Set<number>();
  const selected: Record<string, ProductI> = {};
  const ordered: ConfirmedBuilderPiece[] = [];

  for (const piece of pieces) {
    const step = BUILDER_STEPS.find((item) => item.id === piece.stepId);
    if (!step || seenSteps.has(step.id) || seenProducts.has(piece.idProduct)) {
      return {
        ok: false,
        stepId: piece.stepId,
        message: "Esa pieza está repetida en el armado.",
      };
    }
    seenSteps.add(step.id);
    seenProducts.add(piece.idProduct);

    const found = snapshot.products.find(
      (product) => Number(product.idProduct) === piece.idProduct,
    );
    if (!found) {
      return {
        ok: false,
        stepId: step.id,
        message: `${step.label}: esa pieza no está en el catálogo.`,
      };
    }

    const official: ProductI = { ...found, quantity: 1 };
    if (piece.storeId != null) {
      if (!storeBelongs(official, piece.storeId)) {
        return {
          ok: false,
          stepId: step.id,
          message: `${step.label}: esa bodega no corresponde a la pieza.`,
        };
      }
      official.storeId = piece.storeId;
    }

    const maxStock = resolveProductMaxStock(official);
    official.quantity = Math.min(piece.quantity, Math.max(0, maxStock));

    if (!productMatchesStep(official, step, snapshot.categories)) {
      return {
        ok: false,
        stepId: step.id,
        message: `${step.label}: esa pieza no corresponde a este paso.`,
      };
    }

    selected[step.id] = official;
    ordered.push({ stepId: step.id, product: official });
  }

  const issue = firstBuildIssue(nivel, selected);
  if (issue) {
    return { ok: false, stepId: issue.stepId, message: issue.message };
  }

  return { ok: true, pieces: ordered };
}
