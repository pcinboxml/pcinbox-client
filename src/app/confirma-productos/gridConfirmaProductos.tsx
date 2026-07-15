"use client";

import { GridColDef } from "@mui/x-data-grid";
import { Dispatch, SetStateAction } from "react";
import { MdAutorenew, MdDelete } from "react-icons/md";
import { isTechSmartBranchDisabled } from "@/app/utils/checkoutProviders";

const GridConfirmaProductos = ({
  isSmallScreen,
  formatCurrency,
  loadingRemoveProduct,
  handleRemoveProduct,
  rowsConfirmProducts,
  setRowsConfirmProducts,
  isBuyNowFlow,
  updateBuyNowStore,
  refreshCartFromServer,
  requestPost,
}: {
  isSmallScreen: boolean;
  formatCurrency: any;
  loadingRemoveProduct: boolean;
  handleRemoveProduct: (idProduct: string | number, storeId?: number | null) => void;
  rowsConfirmProducts: any[];
  setRowsConfirmProducts: Dispatch<SetStateAction<any[]>>;
  isBuyNowFlow: boolean;
  updateBuyNowStore: (storeId: number) => void;
  refreshCartFromServer: () => Promise<unknown>;
  requestPost: (...args: any[]) => Promise<any>;
}) => {
  const columns: GridColDef[] = [
    {
      field: "products",
      headerName: "Productos",
      flex: 2, // ocupa más espacio
      minWidth: 150, // mínimo en móvil
      renderCell: (params: any) => (
        <div className="flex flex-col justify-center items-center min-h-[100%] p-1 gap-1">
          <span
            title={params.value}
            className={`text-sm md:text-base text-center break-words ${
              params.row.isUnavailable ? "text-[#B92B3D] line-through opacity-70" : "text-[#808080]"
            }`}
          >
            {params?.value?.length > 150
              ? `${params.value.slice(0, 150)}...`
              : params.value}
          </span>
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
      renderCell: (params: any) => (
        <div className="flex justify-center items-center min-h-[100%] p-1">
          <span className="text-sm md:text-base font-semibold text-[#808080]">
            {params.value}
          </span>
        </div>
      ),
    },
    {
      field: "sucursal",
      headerName: "Sucursal",
      flex: 1,
      minWidth: 150,
      renderCell: (params: any) => {
        const handleChangeSucursal = async (newStoreId: number) => {
          try {
            if (isBuyNowFlow) {
              updateBuyNowStore(newStoreId);
              setRowsConfirmProducts((prevRowsConfirmProducts) =>
                prevRowsConfirmProducts.map((row) =>
                  row.id === params.row.id
                    ? { ...row, storeId: Number(newStoreId) }
                    : row,
                ),
              );
              return;
            }

            const resp = await requestPost(
              { idProduct: params.row.id, storeId: newStoreId },
              "/cart/changeSucursal",
            );

            if (resp.status === 200) {
              await refreshCartFromServer();
              setRowsConfirmProducts((prevRowsConfirmProducts) =>
                prevRowsConfirmProducts.map((row) =>
                  row.id === params.row.id
                    ? { ...row, storeId: Number(newStoreId) }
                    : row,
                ),
              );
            }
          } catch (error) {
            console.error("Error al actualizar sucursal:", error);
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
                      if ((process.env.NEXT_PUBLIC_NODE_ENV === "local" || process.env.NEXT_PUBLIC_NODE_ENV === "qa")) {
                        return ["Arboledas", "dicoags2", "gdl"].includes(
                          branch?.branches?.name,
                        );
                      } else {
                        return ["leon2", "santafe"].includes(
                          branch?.branches?.name,
                        );
                      }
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
                          if ((process.env.NEXT_PUBLIC_NODE_ENV === "local" || process.env.NEXT_PUBLIC_NODE_ENV === "qa")) {
                            switch (sucursal.branches.name) {
                              case "gdl":
                                return "PCinBOX-GDL";
                              case "leon2":
                                return "PCinBOX-León";
                              case "dicoags2":
                                return "PCinBOX-AG2D";
                              case "Arboledas":
                                return "PCinBOX-AGD";
                              case "CDMX":
                                return "PCinBOX-CDMX";
                              case "GDL":
                                return "PCinBOX-GDL";
                              default:
                                return sucursal.branches.name;
                            }
                          } else {
                            switch (sucursal.branches.name) {
                              case "santafe":
                                return "PCinBOX-SFD";
                              case "leon2":
                                return "PCinBOX-León";
                              case "dicoags2":
                                return "PCinBOX-AG2D";
                              case "Arboledas":
                                return "PCinBOX-AGD";
                              case "CDMX":
                                return "PCinBOX-CDMX";
                              case "GDL":
                                return "PCinBOX-GDL";
                              default:
                                return sucursal.branches.name;
                            }
                          }
                        })()}
                      </option>
                    ))}
                  </select>
                );
              })()}
            </div>
          );
        } else {
          return (
            <div className="flex justify-center items-center min-h-[100%]">
              <span
                className="text-[#808080] block text-center"
                style={{ fontSize: "18px", fontWeight: "600" }}
              >
                León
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
      renderCell: (params: any) => (
        <div
          className="flex justify-center items-center"
          style={{
            height: "100%",
          }}
        >
          <button
            disabled={loadingRemoveProduct}
            onClick={() => {
              handleRemoveProduct(params.row?.id, params.row?.storeId);
            }}
            className="p-1 flex justify-center items-center"
          >
            {loadingRemoveProduct ? (
              <MdAutorenew size={20} className="the-spinner" />
            ) : (
              <MdDelete size={25} color="red" />
            )}
          </button>
        </div>
      ),
    },
  ];

  return {
    columns,
  };
};

export default GridConfirmaProductos;
