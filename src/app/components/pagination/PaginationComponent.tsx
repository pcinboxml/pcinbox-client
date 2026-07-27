"use client";
import { Pagination } from "@mui/material";
import React from "react";

const PaginationComponent = ({
  count,
  page,
  onChange,
}: {
  count: number;
  page: number;
  onChange: (event: React.ChangeEvent<unknown>, value: number) => void;
}) => {
  const handleChange = (event: React.ChangeEvent<unknown>, value: number) => {
    event.preventDefault();
    onChange(event, value);
    // Añadir un pequeño retraso asegura que el navegador scrollee 
    // DESPUÉS de que React haya actualizado el DOM con los nuevos resultados.
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      document.documentElement?.scrollTo({ top: 0, behavior: "smooth" });
      document.body?.scrollTo({ top: 0, behavior: "smooth" });
      const mainContent = document.querySelector('main');
      if (mainContent) {
        mainContent.scrollTo({ top: 0, behavior: "smooth" });
      }
    }, 150);
  };

  return (
    <Pagination
      count={count}
      page={page}
      onChange={handleChange}
      sx={{
        display: "flex",
        justifyContent: "flex-end",
        width: "100%",
      }}
    />
  );
};

export default PaginationComponent;
