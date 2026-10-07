"use client";

import { useEffect } from "react";
import SidebarMiCuenta from "../components/sidebar-mi-cuenta/SidebarMiCuenta";
import Table from "../components/table/Table";
import styles from "./mis-pedidos.module.css";
import useMisPedidos from "./useMisPedidos";
import EmptyState from "../components/emptyState/EmptyState";
import { Alert } from "@mui/material";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountLoading from "../components/authGuard/AccountLoading";
import AccountAuthRequired from "../components/authGuard/AccountAuthRequired";

const MisPedidos = () => {
  const { isAuthenticated } = useAuthGuard();
  const { rows, columns, loading, errorMsg, handleGetPedidosByUser } =
    useMisPedidos();

  useEffect(() => {
    if (isAuthenticated) {
      handleGetPedidosByUser();
    }
  }, [isAuthenticated]);

  if (isAuthenticated === null) {
    return <AccountLoading label="Verificando sesión..." />;
  }

  if (!isAuthenticated) {
    return <AccountAuthRequired />;
  }

  return (
    <section className={styles.section}>
      <div className={styles.sidebarWrap}>
        <SidebarMiCuenta />
      </div>

      <div className={styles.content}>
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
          Mis pedidos
        </span>

        {errorMsg ? (
          <Alert severity="error" className="mb-3">
            {errorMsg}
          </Alert>
        ) : null}

        {loading ? (
          <AccountLoading label="Cargando pedidos..." />
        ) : rows && rows.length > 0 ? (
          <Table rowsDataGrid={rows} columnsDataGrid={columns} />
        ) : (
          <EmptyState
            title="Sin pedidos por ahora"
            description="No tienes pedidos pagados en este momento."
            icon="orders"
          />
        )}
      </div>
    </section>
  );
};

export default MisPedidos;
