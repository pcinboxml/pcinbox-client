import ProductI from "@/app/interfaces/products/product.interface";
import { productCatalogText } from "@/app/utils/catalogText";
import { textHasLooseBrand } from "@/app/utils/looseMatch";
import type { CatalogBrand } from "./builderCatalogCache";

/** Intel, INTELX, INTELx700, Intel Core, Giga Byte y TPLINK coinciden. "inteligente" no. */
export function textHasBrand(brandName: string, text: unknown): boolean {
  return textHasLooseBrand(brandName, text);
}

function brandTextOf(product: ProductI): string {
  return productCatalogText(product);
}

export function productMatchesBrand(
  product: ProductI,
  brand: CatalogBrand,
  brands: CatalogBrand[],
): boolean {
  const marcaId = Number((product as ProductI & { marcaId?: number }).marcaId);
  if (marcaId > 0) {
    const own = brands.find((item) => item.id === marcaId);
    if (own && (own.id === brand.id || textHasBrand(brand.name, own.name) || textHasBrand(own.name, brand.name))) {
      return true;
    }
  }
  return textHasBrand(brand.name, brandTextOf(product));
}

export function brandsInProducts(
  products: ProductI[],
  brands: CatalogBrand[],
): CatalogBrand[] {
  return brands
    .filter((brand) => products.some((product) => productMatchesBrand(product, brand, brands)))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}
