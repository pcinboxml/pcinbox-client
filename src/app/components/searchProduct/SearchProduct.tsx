"use client";

import React from "react";
import { useTheme, useMediaQuery } from "@mui/material";
import SearchProductDesktop from "./SearchProductDesktop";
import SearchProductMobile from "./SearchProductMobile";

interface SearchProductProps {
  setIsFocusedSearch: (focused: boolean) => void;
}

const SearchProduct = ({ setIsFocusedSearch }: SearchProductProps) => {
  const theme = useTheme();
  // En pantallas lg o mayores mostramos el desktop (el modal avanzado)
  // En pantallas md o menores (móviles) mostramos el mobile (el autocomplete nativo)
  const isMobile = useMediaQuery(theme.breakpoints.down("lg"));

  if (isMobile) {
    return <SearchProductMobile setIsFocusedSearch={setIsFocusedSearch} />;
  }

  return <SearchProductDesktop setIsFocusedSearch={setIsFocusedSearch} />;
};

export default SearchProduct;
