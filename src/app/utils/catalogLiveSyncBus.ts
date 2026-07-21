import ProductI from "../interfaces/products/product.interface";

export type CatalogLiveUpdate = {
  idProduct: number;
  price?: number;
  stock?: number;
  active?: number;
  branches?: Record<string, number>;
  source: "cron" | "proveedor" | "pagos";
};

export type CatalogLiveSyncEvent = {
  updates: CatalogLiveUpdate[];
  affectedProducts: ProductI[];
  cartSnapshot?: ProductI[];
  buyNowSnapshot?: ProductI | null;
};

type CatalogLiveListener = (event: CatalogLiveSyncEvent) => void;

const listeners = new Set<CatalogLiveListener>();

export function subscribeCatalogLiveSync(listener: CatalogLiveListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyCatalogLiveSync(event: CatalogLiveSyncEvent) {
  listeners.forEach((listener) => listener(event));
}
