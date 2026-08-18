"use client";

import CheckoutProductCard, {
  CheckoutProductCardsList,
} from "@/app/components/checkout/CheckoutProductCard";

type ResumenProductCardsProps = {
  rows: any[];
  productsToShow?: any[];
  formatCurrency: (value: number) => string;
  changingSucursal: boolean;
  onChangeSucursal: (row: any, newStoreId: number) => void | Promise<void>;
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
  onChangeSucursal,
}: ResumenProductCardsProps) {
  return (
    <CheckoutProductCardsList>
      {rows.map((row) => {
        const idProduct = row.idProduct ?? row.id;
        return (
          <CheckoutProductCard
            key={`${idProduct}-${row.storeId ?? "na"}`}
            mode="branch"
            formatCurrency={formatCurrency}
            controlsDisabled={changingSucursal}
            onBranchChange={(newStoreId) => {
              void onChangeSucursal(row, newStoreId);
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
