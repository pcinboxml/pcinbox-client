import ProductI from "@/app/interfaces/products/product.interface";
import { publicEnv } from "@/app/config/env";
import { CatalogCategory } from "./builderSteps";

export type CatalogBrand = { id: number; name: string };

export type CatalogSnapshot = {
  products: ProductI[];
  categories: CatalogCategory[];
  marcas: CatalogBrand[];
  loadedAt: number;
};

const TTL_MS = 30_000;

let snapshot: CatalogSnapshot | null = null;
let pending: Promise<CatalogSnapshot> | null = null;

async function readJson(path: string): Promise<unknown> {
  const response = await fetch(`${publicEnv.apiUrlProveedor}${path}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`No se pudo leer ${path}`);
  }
  return response.json();
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

async function fetchSnapshot(): Promise<CatalogSnapshot> {
  const [productsBody, categoriesBody, brandsBody] = await Promise.all([
    readJson("/getAllProduct"),
    readJson("/getAllCategoriPrincipal"),
    readJson("/getAllMarca"),
  ]);

  const productsRoot = productsBody as { data?: unknown };
  const categoriesRoot = categoriesBody as { data?: { data?: unknown } };
  const brandsRoot = brandsBody as { data?: { data?: unknown } };

  const categories = asList(categoriesRoot.data?.data)
    .map((item) => {
      const row = item as { idCategorie?: number; name?: string };
      return {
        idCategorie: Number(row.idCategorie),
        name: String(row.name ?? ""),
      };
    })
    .filter((item) => item.idCategorie > 0 && item.name);

  const marcas = asList(brandsRoot.data?.data)
    .map((item) => {
      const row = item as { idMarca?: number; name?: string };
      return { id: Number(row.idMarca), name: String(row.name ?? "").trim() };
    })
    .filter((item) => item.id > 0 && item.name);

  return {
    products: asList(productsRoot.data) as ProductI[],
    categories,
    marcas,
    loadedAt: Date.now(),
  };
}

async function refreshSnapshot(): Promise<CatalogSnapshot> {
  if (pending) return pending;
  pending = fetchSnapshot()
    .then((next) => {
      snapshot = next;
      return next;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

/** Una sola copia del catálogo. Las páginas del armado salen de aquí. */
export async function getBuilderCatalog(): Promise<CatalogSnapshot> {
  if (!publicEnv.apiUrlProveedor) {
    throw new Error("Falta la URL del catálogo");
  }
  if (snapshot && Date.now() - snapshot.loadedAt < TTL_MS) return snapshot;
  if (snapshot) {
    void refreshSnapshot().catch(() => undefined);
    return snapshot;
  }
  return refreshSnapshot();
}
