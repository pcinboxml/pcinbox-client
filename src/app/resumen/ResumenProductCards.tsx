"use client";

import CheckoutProductCard, {
  CheckoutProductCardsList,
} from "@/app/components/checkout/CheckoutProductCard";

type ResumenProductCardsProps = {
  rows: any[];
  productsToShow?: any[];
  formatCurrency: (value: number) => string;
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
}: ResumenProductCardsProps) {
  return (
    <CheckoutProductCardsList>
      {rows.map((row) => (
        <CheckoutProductCard
          key={`${row.id}-${row.storeId ?? "na"}`}
          mode="readonly"
          formatCurrency={formatCurrency}
          item={{
            id: row.id,
            products: row.products,
            quantity: Number(row.quantity),
            sucursal: row.sucursal,
            storeId: row.storeId,
            lineTotal: Number(row.price),
            imageUrl: resolveProductImage(productsToShow, row.id),
          }}
        />
      ))}
    </CheckoutProductCardsList>
  );
}
