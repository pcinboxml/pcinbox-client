"use client";

import { useEffect } from "react";
import SidebarMiCuenta from "../components/sidebar-mi-cuenta/SidebarMiCuenta";
import Table from "../components/table/Table";
import styles from "./mis-pedidos.module.css";
import useMisPedidos from "./useMisPedidos";
import { Alert } from "@mui/material";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountLoading from "../components/authGuard/AccountLoading";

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
    return null;
  }

  return (
    <section className={styles.section}>
      <div className="w-[280px] border">
        <SidebarMiCuenta />
      </div>

      <div className="w-[80%] border p-3">
        <span
          className="text-[#bb3d4b]"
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
          <Alert severity="info">
            No tienes pedidos pagados por el momento.
          </Alert>
        )}
      </div>
    </section>
  );
};

export default MisPedidos;
