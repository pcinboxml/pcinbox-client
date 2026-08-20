"use client";

import { GridColDef } from "@mui/x-data-grid";
import { Dispatch, SetStateAction } from "react";
import { MdAutorenew, MdDelete } from "react-icons/md";
import { isTechSmartBranchDisabled } from "@/app/utils/checkoutProviders";
import { checkoutLineUiKey } from "@/app/utils/checkoutStorage";
import { CartQtyInput } from "@/app/components/UI/CartQtyInput";
import Link from "next/link";
import { useTheContext } from "@/app/services/globalContext";
import { openActionErrorModal } from "@/app/utils/actionErrorModal";

const GridConfirmaProductos = ({
  isSmallScreen,
  formatCurrency,
  loadingRemoveProduct,
  removingProductKey,
  handleRemoveProduct,
  rowsConfirmProducts,
  setRowsConfirmProducts,
  isBuyNowFlow,
  updateBuyNowStore,
  refreshCartFromServer,
  requestPost,
  changingSucursal,
  beginChangingSucursal,
  endChangingSucursal,
}: {
  isSmallScreen: boolean;
  formatCurrency: any;
  loadingRemoveProduct: boolean;
  removingProductKey: string | null;
  handleRemoveProduct: (idProduct: string | number, storeId?: number | null) => void;
  rowsConfirmProducts: any[];
  setRowsConfirmProducts: Dispatch<SetStateAction<any[]>>;
  isBuyNowFlow: boolean;
  updateBuyNowStore: (storeId: number) => void;
  refreshCartFromServer: () => Promise<unknown>;
  requestPost: (...args: any[]) => Promise<any>;
  changingSucursal: boolean;
  beginChangingSucursal: () => boolean;
  endChangingSucursal: () => void;
}) => {
  const { setDataModal } = useTheContext();
  const columns: GridColDef[] = [
    {
      field: "products",
      headerName: "Productos",
      flex: 2, // ocupa más espacio
      minWidth: 150, // mínimo en móvil
      renderCell: (params: any) => (
        <div className="flex flex-col justify-center items-center min-h-[100%] p-1 gap-1">
          <Link href={`/detailsProduct/${params.row.idProduct ?? params.row.id}`} passHref>
            <span
              title={params.value}
              className={`text-sm md:text-base text-center break-words hover:underline transition-colors cursor-pointer ${
                params.row.isUnavailable ? "text-[#B92B3D] line-through opacity-70" : "text-[#B92B3D]"
              }`}
            >
              {params?.value?.length > 150
                ? `${params.value.slice(0, 150)}...`
                : params.value}
            </span>
          </Link>
          {params.row.availabilityMessage ? (
            <span className="text-xs font-semibold text-[#B92B3D]">
              {params.row.availabilityMessage}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      field: "quantity",
      headerName: "Cantidad",
      flex: 0.5,
      minWidth: 150,
      renderCell: (params: any) => {
        return (
          <div className="flex justify-center items-center min-h-[100%] p-1">
            <CartQtyInput
              qty={params.value}
              maxStock={(() => {
                const sucursales = Array.isArray(params.row.sucursal) ? params.row.sucursal : [];
                const currentBranch = sucursales.find((s: any) => s.branchId === params.row.storeId);
                if (currentBranch) return currentBranch.stock;
                if (params.row.stock !== undefined && params.row.stock !== null && !isNaN(params.row.stock)) {
                  return params.row.stock;
                }
                return 999;
              })()}
              disabled={
                params.row.isUnavailable ||
                changingSucursal ||
                loadingRemoveProduct
              }
              onChange={async (newQty) => {
                if (changingSucursal || loadingRemoveProduct) return;
                try {
                  const resp = await requestPost(
                    {
                      idProduct: params.row.idProduct ?? params.row.id,
                      quantity: newQty,
                      storeId: params.row.storeId,
                    },
                    "/cart/changeQuantity"
                  );
                  if (resp?.status === 200) {
                    await refreshCartFromServer();
                    setRowsConfirmProducts((prev) =>
                      prev.map((row) =>
                        String(row.id) === String(params.row.id)
                          ? { ...row, quantity: newQty }
                          : row
                      )
                    );
                  } else {
                    openActionErrorModal(setDataModal, {
                      title: "No se actualizó la cantidad",
                      message:
                        "No pudimos guardar la nueva cantidad. Intenta de nuevo.",
                    });
                  }
                } catch (err) {
                  openActionErrorModal(setDataModal, {
                    title: "No se actualizó la cantidad",
                    message:
                      "Ocurrió un problema al cambiar la cantidad. Revisa tu conexión e intenta de nuevo.",
                  });
                }
              }}
              style={{
                width: "45px",
                textAlign: "center",
                border: "1px solid #ddd",
                borderRadius: "4px",
                padding: "2px",
                fontSize: "14px",
                fontWeight: "600",
                color: "#808080",
                MozAppearance: "textfield",
              }}
            />
          </div>
        );
      },
    },
    {
      field: "sucursal",
      headerName: "Sucursal",
      flex: 1,
      minWidth: 150,
      renderCell: (params: any) => {
        const handleChangeSucursal = async (newStoreId: number) => {
          if (Number(newStoreId) === Number(params.row.storeId)) return;

          try {
            const sucursalesValidas = Array.isArray(params.row.sucursal) ? params.row.sucursal : [];
            const newBranchInfo = sucursalesValidas.find((s: any) => s.branchId === newStoreId);
            const newStockMax = newBranchInfo ? newBranchInfo.stock : 999;
            
            let finalQuantity = params.row.quantity;
            let showQuantityAlert = false;
            
            if (finalQuantity > newStockMax) {
              finalQuantity = newStockMax;
              showQuantityAlert = true;
            }

            if (isBuyNowFlow) {
              updateBuyNowStore(newStoreId);
              setRowsConfirmProducts((prevRowsConfirmProducts) =>
                prevRowsConfirmProducts.map((row) => {
                  if (String(row.id) !== String(params.row.id)) return row;
                  const idProduct = row.idProduct ?? row.id;
                  return {
                    ...row,
                    id: `${idProduct}:${newStoreId}`,
                    idProduct,
                    storeId: Number(newStoreId),
                    quantity: finalQuantity,
                  };
                }),
              );
              if (showQuantityAlert) {
                alert(`La cantidad ha sido reducida a ${newStockMax} debido al inventario disponible en la nueva sucursal.`);
              }
              return;
            }

            if (!beginChangingSucursal()) return;

            let didApply = false;
            try {
              const resp = await requestPost(
                {
                  idProduct: params.row.idProduct ?? params.row.id,
                  storeId: newStoreId,
                },
                "/cart/changeSucursal",
              );

              if (resp.status === 200) {
                await refreshCartFromServer();
                setRowsConfirmProducts((prevRowsConfirmProducts) =>
                  prevRowsConfirmProducts.map((row) => {
                    if (String(row.id) !== String(params.row.id)) return row;
                    const idProduct = row.idProduct ?? row.id;
                    return {
                      ...row,
                      id: `${idProduct}:${newStoreId}`,
                      idProduct,
                      storeId: Number(newStoreId),
                      quantity: finalQuantity,
                    };
                  }),
                );
                didApply = true;
              }
            } finally {
              endChangingSucursal();
            }

            if (didApply && showQuantityAlert) {
              alert(`La cantidad ha sido reducida a ${newStockMax} debido al inventario disponible en la nueva sucursal.`);
            } else if (!didApply) {
              openActionErrorModal(setDataModal, {
                title: "No se cambió la sucursal",
                message:
                  "No pudimos actualizar la sucursal del producto. Intenta de nuevo.",
              });
            }
          } catch (error) {
            openActionErrorModal(setDataModal, {
              title: "No se cambió la sucursal",
              message:
                "Ocurrió un problema al cambiar de sucursal. Revisa tu conexión e intenta de nuevo.",
            });
          }
        };

        if (
          params.value &&
          Array.isArray(params.value) &&
          params.value.length > 0
        ) {
          return (
            <div className="flex justify-center items-center min-h-[100%]">
              {(() => {
                // 1️⃣ Filtrar sucursales permitidas
                // const sucursalesValidas = Array.isArray(params.value)
                //   ? params.value.filter((sucursal: any) =>
                //       ["leon2", "santafe"].includes(sucursal?.branches?.name),
                //     )
                //   : params.value;

                let sucursalesValidas = [];

                if (Array.isArray(params.value)) {
                  sucursalesValidas = params.value.filter((branch: any) => {
                    if (branch?.branches?.providerId === 3) {
                      return ["leon2", "santafe"].includes(
                        branch?.branches?.name,
                      );
                    } else if (branch?.branches?.providerId === 2) {
                      return !isTechSmartBranchDisabled(branch?.branches?.name);
                    } else {
                      return [];
                    }
                  });
                }

                // 2️⃣ Verificar si el storeId actual existe en las opciones
                const storeIdValido = sucursalesValidas.some(
                  (sucursal: any) => sucursal.branchId === params.row.storeId,
                );

                // 3️⃣ Definir el value seguro del select
                const selectValue = storeIdValido
                  ? params.row.storeId.toString()
                  : sucursalesValidas[0]?.branchId?.toString() || "";

                // 4️⃣ Si no hay sucursales válidas, mostrar fallback
                if (sucursalesValidas.length === 0) {
                  return (
                    <span
                      className="text-[#808080] block text-center"
                      style={{ fontSize: "16px", fontWeight: "600" }}
                    >
                      Sin sucursal
                    </span>
                  );
                }

                return (
                  <select
                    className="form-select border-gray-300"
                    value={selectValue}
                    disabled={
                      changingSucursal ||
                      loadingRemoveProduct ||
                      Boolean(params.row.isUnavailable)
                    }
                    onChange={(e) =>
                      handleChangeSucursal(Number(e.target.value))
                    }
                  >
                    {sucursalesValidas.map((sucursal: any) => (
                      <option
                        key={sucursal.idProductStock}
                        value={sucursal.branchId}
                        disabled={sucursal.stock === 0}
                      >
                        {(() => {
                          let branchName = "";
                          if (process.env.NEXT_PUBLIC_NODE_ENV === "local") {
                            switch (sucursal.branches.name) {
                              case "gdl":
                                branchName = "PCinBOX-GDL"; break;
                              case "leon2":
                                branchName = "PCinBOX-León"; break;
                              case "dicoags2":
                                branchName = "PCinBOX-AG2D"; break;
                              case "Arboledas":
                                branchName = "PCinBOX-AGD"; break;
                              case "CDMX":
                                branchName = "PCinBOX-CDMX"; break;
                              case "GDL":
                                branchName = "PCinBOX-GDL"; break;
                              default:
                                branchName = sucursal.branches.name; break;
                            }
                          } else {
                            switch (sucursal.branches.name) {
                              case "santafe":
                                branchName = "PCinBOX-SFD"; break;
                              case "leon2":
                                branchName = "PCinBOX-León"; break;
                              case "dicoags2":
                                branchName = "PCinBOX-AG2D"; break;
                              case "Arboledas":
                                branchName = "PCinBOX-AGD"; break;
                              case "CDMX":
                                branchName = "PCinBOX-CDMX"; break;
                              case "GDL":
                                branchName = "PCinBOX-GDL"; break;
                              default:
                                branchName = sucursal.branches.name; break;
                            }
                          }
                          return `${branchName} (${sucursal.stock})`;
                        })()}
                      </option>
                    ))}
                  </select>
                );
              })()}
            </div>
          );
        } else {
          let stockProvider1 = 999;
          if (params.row.stock !== undefined && params.row.stock !== null && !isNaN(params.row.stock)) {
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
      },
    },
    {
      field: "totalConIva",
      headerName: "Precio Unitario",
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
      field: "total",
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
            disabled={loadingRemoveProduct || changingSucursal}
            onClick={() => {
              handleRemoveProduct(
                params.row?.idProduct ?? params.row?.id,
                params.row?.storeId,
              );
            }}
            className="p-1 flex justify-center items-center"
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

  return {
    columns,
  };
};

export default GridConfirmaProductos;
