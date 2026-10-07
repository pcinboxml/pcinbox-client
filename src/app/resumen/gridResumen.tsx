"use client";

import Link from "next/link";
import { MdAutorenew, MdDelete } from "react-icons/md";
import useService from "../services/useService";
import { getBranchDisplayName } from "@/app/utils/branchDisplay";
import { isTechSmartBranchDisabled } from "@/app/utils/checkoutProviders";
import {
  checkoutLineUiKey,
  normalizeStoreId,
} from "@/app/utils/checkoutStorage";

function filterValidBranches(branches: any[] | null | undefined) {
  if (!Array.isArray(branches)) return [];
  return branches.filter((branch) => {
    const providerId = Number(branch?.branches?.providerId);
    if (providerId === 3) {
      return ["leon2", "santafe"].includes(String(branch?.branches?.name));
    }
    if (providerId === 2) {
      return !isTechSmartBranchDisabled(branch?.branches?.name);
    }
    return Boolean(branch?.branchId);
  });
}

const GridResumen = ({
  isSmallScreen,
  productSubtotal,
  changingSucursal,
  loadingRemoveProduct,
  removingProductKey,
  onChangeSucursal,
  onRemoveProduct,
}: {
  isSmallScreen: boolean;
  productSubtotal?: number;
  changingSucursal: boolean;
  loadingRemoveProduct: boolean;
  removingProductKey: string | null;
  onChangeSucursal: (row: any, newStoreId: number) => void | Promise<void>;
  onRemoveProduct: (idProduct: string | number, storeId?: number | null) => void;
}) => {
  const { formatCurrency } = useService();
  const { productsToShow } = useService();

  // const productsToShow =
  //   checkoutMode === "buy_now" && buyNowProduct != null
  //     ? [buyNowProduct]
  //     : dataCart;

  const rows = productsToShow
    ? productsToShow.map((itemCart) => ({
        id: `${itemCart.idProduct}:${itemCart.storeId ?? "null"}`,
        idProduct: itemCart.idProduct,
        products: `${itemCart.name} ${itemCart.description}`,
        quantity: Number(itemCart.quantity),
        sucursal: itemCart.product_stock,
        storeId: normalizeStoreId(itemCart?.storeId),
        providerId: itemCart.providerId ?? null,
        licenseType: itemCart.licenseType ?? null,
        stock: itemCart.stock,
        unitPrice: Number(itemCart.price),
        price: Number(itemCart.price) * Number(itemCart.quantity),
      }))
    : [];

  const columns = [
    {
      field: "quantity",
      headerName: "Cantidad",
      flex: isSmallScreen ? undefined : 0.5,
      minWidth: 150,
      renderCell: (params: any) => (
        <div className="flex justify-center items-center min-h-[100%] p-1">
          <span className="text-center text-sm md:text-base font-semibold text-[#808080]">
            {params.value}
          </span>
        </div>
      ),
    },
    {
      field: "products",
      headerName: "Productos",
      flex: 2,
      minWidth: 180,
      renderCell: (params: any) => (
        <div className="flex flex-col justify-center items-center min-h-[100%] p-1 gap-1">
          <Link href={`/detailsProduct/${params.row.idProduct ?? params.row.id}`} passHref>
            <span
              title={params.value}
              className="text-sm md:text-base text-center break-words hover:underline transition-colors cursor-pointer text-[var(--checkout-brand)]"
            >
              {params?.value?.length > 150
                ? `${params.value.slice(0, 150)}...`
                : params.value}
            </span>
          </Link>
        </div>
      ),
    },
    {
      field: "sucursal",
      headerName: "Bodega",
      flex: 1,
      minWidth: 150,
      renderCell: (params: any) => {
        const sucursalesValidas = filterValidBranches(params.row.sucursal);
        const storeIdValido = sucursalesValidas.some(
          (sucursal: any) =>
            Number(sucursal.branchId) === Number(params.row.storeId),
        );
        const selectValue = storeIdValido
          ? String(params.row.storeId)
          : String(sucursalesValidas[0]?.branchId ?? "");

        if (sucursalesValidas.length === 0) {
          let stockProvider1 = 999;
          if (
            params.row.stock !== undefined &&
            params.row.stock !== null &&
            !Number.isNaN(params.row.stock)
          ) {
            stockProvider1 = params.row.stock;
          }

          return (
            <div className="flex justify-center items-center min-h-[100%]">
              <span
                className="text-[#808080] block text-center"
                style={{ fontSize: "18px", fontWeight: "600" }}
              >
                {stockProvider1 === 999 ? "León" : `León (${stockProvider1})`}
              </span>
            </div>
          );
        }

        return (
          <div className="flex justify-center items-center min-h-[100%]">
            <select
              className="form-select border-gray-300 dark:border-zinc-600"
              value={selectValue}
              disabled={changingSucursal || loadingRemoveProduct}
              onChange={(e) => {
                void onChangeSucursal(params.row, Number(e.target.value));
              }}
            >
              {sucursalesValidas.map((sucursal: any) => (
                <option
                  key={String(sucursal.idProductStock ?? sucursal.branchId)}
                  value={String(sucursal.branchId)}
                  disabled={Number(sucursal.stock) === 0}
                >
                  {getBranchDisplayName(sucursal)} ({sucursal.stock ?? 0})
                </option>
              ))}
            </select>
          </div>
        );
      },
    },
    {
      field: "price",
      headerName: "Precio Total",
      flex: 1,
      minWidth: 150,
      renderCell: (params: any) => (
        <div className="flex justify-center items-center min-h-[100%] p-1">
          <span className="text-center text-sm md:text-base font-semibold text-[#808080]">
            {formatCurrency(Number(params.value))}
          </span>
        </div>
      ),
    },
    {
      field: "action",
      headerName: "",
      flex: 0.3,
      minWidth: 50,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: (params: any) => {
        const rowKey = checkoutLineUiKey(
          params.row?.idProduct ?? params.row?.id,
          params.row?.storeId,
        );
        const isRemovingThis = removingProductKey === rowKey;

        return (
        <div
          className="flex justify-center items-center"
          style={{
            height: "100%",
          }}
        >
          <button
            type="button"
            disabled={loadingRemoveProduct || changingSucursal}
            onClick={() => {
              onRemoveProduct(
                params.row?.idProduct ?? params.row?.id,
                params.row?.storeId,
              );
            }}
            className="p-1 flex justify-center items-center"
            aria-label="Eliminar producto"
          >
            {isRemovingThis ? (
              <MdAutorenew size={20} className="the-spinner" />
            ) : (
              <MdDelete size={25} color="red" />
            )}
          </button>
        </div>
        );
      },
    },
  ];

  // --- Corrección de la lógica de cálculo ---

  // 1. Subtotal: Suma de los precios totales de cada línea (ya incluye cantidad)
  const subtotal = productSubtotal ?? 0;
  const totalPagar = subtotal;

  return {
    rows,
    columns,
    subtotal, // Se devuelve el subtotal corregido
    //totalIVA,
    totalPagar, // Se devuelve el total corregido
  };
};

export default GridResumen;
