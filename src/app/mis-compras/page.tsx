"use client";

import { useEffect } from "react";
import OrderTimeLine from "../components/orderTimeLine/OrderTimeLine";
import SidebarMiCuenta from "../components/sidebar-mi-cuenta/SidebarMiCuenta";
import { trackingSteps } from "./gridMisCompras";
import useMisCompras from "./useMisCompras";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountLoading from "../components/authGuard/AccountLoading";
import AccountAuthRequired from "../components/authGuard/AccountAuthRequired";

const MisCompras = () => {
  const { isAuthenticated } = useAuthGuard();
  const {
    handleMisCompras,
    dataHistoryCompras,
    listError,
    loadingHistory,
  } = useMisCompras();

  useEffect(() => {
    if (isAuthenticated === true) {
      handleMisCompras();
    }
  }, [isAuthenticated]);

  if (isAuthenticated === null) {
    return <AccountLoading label="Verificando sesión..." />;
  }

  if (!isAuthenticated) {
    return <AccountAuthRequired />;
  }

  return (
    <section
      className="w-[80%] mx-auto flex border"
      style={{
        width: "80% !important",
        margin: "auto",
        display: "flex",
      }}
    >
      <div className="w-[280px] border ">
        <SidebarMiCuenta />
      </div>

      <main className="w-full p-3">
        <span
          className="text-[var(--app-brand)]"
          style={{
            fontWeight: "bold",
            fontSize: "20px",
            marginBottom: "10px",
            marginTop: "10px",
            display: "block",
          }}
        >
          Mis compras
        </span>
        <p className="text-gray-600 dark:text-zinc-300 mb-6">
          Compras en curso (
          {dataHistoryCompras &&
            dataHistoryCompras.filter((c) => c.status == "paid").length}
          )
        </p>

        {listError ? (
          <div
            className="mb-6 p-4 rounded border border-red-200 bg-red-50 text-red-800 dark:bg-red-950/50 dark:border-red-800 dark:text-red-200"
            data-cy="mis-compras-list-error"
            style={{ display: "grid", gap: 12 }}
          >
            <p>{listError}</p>
            <button
              type="button"
              data-cy="mis-compras-list-retry"
              className="justify-self-start px-4 py-2 rounded bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)]"
              onClick={() => void handleMisCompras()}
            >
              Reintentar
            </button>
          </div>
        ) : loadingHistory ? (
          <p className="text-gray-500 dark:text-zinc-400 mb-6">Cargando tus compras...</p>
        ) : (
          <div className="bg-white dark:bg-zinc-900 mb-10">
            <OrderTimeLine steps={trackingSteps} product={dataHistoryCompras} />
          </div>
        )}
      </main>
    </section>
  );
};

export default MisCompras;
