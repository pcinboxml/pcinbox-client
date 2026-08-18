"use client";

import CheckoutProductCard, {
  CheckoutProductCardsList,
} from "@/app/components/checkout/CheckoutProductCard";
import { checkoutLineUiKey } from "@/app/utils/checkoutStorage";

type ResumenProductCardsProps = {
  rows: any[];
  productsToShow?: any[];
  formatCurrency: (value: number) => string;
  changingSucursal: boolean;
  loadingRemoveProduct: boolean;
  removingProductKey: string | null;
  onChangeSucursal: (row: any, newStoreId: number) => void | Promise<void>;
  onRemoveProduct: (idProduct: string | number, storeId?: number | null) => void;
};

function resolveProductImage(productsToShow: any[] | undefined, id: any) {
  const product = productsToShow?.find(
    (p) => String(p.idProduct) === String(id),
  );
  const raw =
    product?.imageUrl ?? product?.image_url ?? product?.imageUrls ?? [];
  if (Array.isArray(raw) && typeof raw[0] === "string") return raw[0];
  if (typeof raw === "string") return raw;
  return null;
}

export default function ResumenProductCards({
  rows,
  productsToShow,
  formatCurrency,
  changingSucursal,
  loadingRemoveProduct,
  removingProductKey,
  onChangeSucursal,
  onRemoveProduct,
}: ResumenProductCardsProps) {
  return (
    <CheckoutProductCardsList>
      {rows.map((row) => {
        const idProduct = row.idProduct ?? row.id;
        const key = checkoutLineUiKey(idProduct, row.storeId);
        return (
          <CheckoutProductCard
            key={key}
            mode="branch"
            formatCurrency={formatCurrency}
            controlsDisabled={changingSucursal || loadingRemoveProduct}
            loadingRemove={removingProductKey === key}
            onBranchChange={(newStoreId) => {
              void onChangeSucursal(row, newStoreId);
            }}
            onRemove={() => {
              onRemoveProduct(idProduct, row.storeId);
            }}
            item={{
              id: idProduct,
              products: row.products,
              quantity: Number(row.quantity),
              sucursal: row.sucursal,
              storeId: row.storeId,
              lineTotal: Number(row.price),
              stock: row.stock,
              imageUrl: resolveProductImage(productsToShow, idProduct),
            }}
          />
        );
      })}
    </CheckoutProductCardsList>
  );
}
