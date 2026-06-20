"use client";

import {
  Autocomplete,
  createFilterOptions,
  TextField,
  Box,
  Typography,
  Avatar,
  Chip,
  InputAdornment,
  Paper,
} from "@mui/material";
import { SyntheticEvent, useEffect, useState } from "react";
import useEnterpriseSearch from "@/app/hooks/useEnterpriseSearch";
import useService from "@/app/services/useService";
import ProductI from "@/app/interfaces/products/product.interface";
import { usePathname } from "next/navigation";
import "./searchProduct.css";

interface SearchProductProps {
  setIsFocusedSearch: (focused: boolean) => void;
  onNavigate?: () => void;
}

const AutocompleteAny = Autocomplete as any;

const buildSearchRoute = (params: {
  idProduct?: string | number;
  name?: string;
  categoryId?: string | number;
}) => {
  const query = new URLSearchParams();
  query.set("idProduct", params.idProduct != null ? String(params.idProduct) : "");
  if (params.name) query.set("name", params.name);
  if (params.categoryId != null) query.set("categoryId", String(params.categoryId));
  return `/result-search-category?${query.toString()}`;
};

function getSearchOptionKey(option: {
  isHistory?: boolean;
  idProduct?: string | number;
  providerId?: string | number;
  sku?: string;
  upc?: string;
  query?: string;
}): string {
  if (option.isHistory) {
    return String(option.idProduct ?? option.query ?? "history");
  }

  const parts = [option.idProduct, option.providerId, option.sku, option.upc].filter(
    (value) => value != null && value !== "",
  );

  return parts.length > 0 ? parts.map(String).join("-") : `product-${option.sku ?? option.upc ?? "unknown"}`;
}

function dedupeSearchResults<T extends { idProduct?: string | number; sku?: string; upc?: string }>(
  items: T[],
): T[] {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = getSearchOptionKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const SearchProduct = ({ setIsFocusedSearch, onNavigate }: SearchProductProps) => {
  const { onRouterLink } = useService();
  const pathname = usePathname();
  const [inputValue, setInputValue] = useState<string>("");
  const [selectedValue, setSelectedValue] = useState<ProductI | null>(null);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);

  // ── Cerrar backdrop cuando la ruta cambia (navegación completada) ─────────
  useEffect(() => {
    setIsFocusedSearch(false);
    setInputValue("");
    setSelectedValue(null);
  }, [pathname]);

  // Cargar historial de búsqueda de localStorage al montar
  useEffect(() => {
    if (typeof window !== "undefined") {
      const history = localStorage.getItem("search_history");
      if (history) {
        try {
          setSearchHistory(JSON.parse(history));
        } catch (e) {
          setSearchHistory([]);
        }
      }
    }
  }, []);

  const saveSearchToHistory = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchHistory((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
      const newHistory = [trimmed, ...filtered].slice(0, 10);
      localStorage.setItem("search_history", JSON.stringify(newHistory));
      return newHistory;
    });
  };

  const deleteHistoryItem = (queryToDelete: string) => {
    setSearchHistory((prev) => {
      const newHistory = prev.filter((item) => item !== queryToDelete);
      localStorage.setItem("search_history", JSON.stringify(newHistory));
      return newHistory;
    });
  };

  const { data: searchResults = [], isSearching } =
    useEnterpriseSearch(inputValue);

  const navigateToSearch = (route: string) => {
    onNavigate?.();
    onRouterLink(route);
  };

  // Mapear historial a opciones compatibles
  const historyOptions = searchHistory.map((query) => ({
    idProduct: `history-${query}`,
    isHistory: true,
    query,
    name: query,
  }));

  const optionsToRender =
    inputValue.length >= 3 ? dedupeSearchResults(searchResults) : historyOptions;

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    }).format(value);
  };

  const filterOptions = createFilterOptions({
    stringify: (option: any) => {
      if (option.isHistory) return option.query || "";
      return `${option.name ?? ""} ${option.description ?? ""} ${option.sku ?? ""} ${option.upc ?? ""}`;
    },
  });

  const handleSelect = (
    event: SyntheticEvent<Element, Event>,
    value: ProductI | null,
  ) => {
    if (!value) return;

    if (value.name) {
      saveSearchToHistory(value.name);
    } else if (inputValue.trim()) {
      saveSearchToHistory(inputValue);
    }

    // Cerrar backdrop PRIMERO, antes de navegar
    setIsFocusedSearch(false);
    setSelectedValue(null);
    setInputValue("");

    navigateToSearch(
      buildSearchRoute({
        idProduct: value.idProduct,
        name: value.name,
        categoryId: value.categoryId,
      }),
    );
  };

  // ── Abrir/cerrar backdrop según longitud del input ────────────────────────
  // FIX: bidireccional — también cierra cuando el input se vacía o es corto
  useEffect(() => {
    setIsFocusedSearch(inputValue.length >= 3);
  }, [inputValue]);

  return (
    <form
      style={{ zIndex: "25", position: "relative" }}
      className="flex w-full"
      onSubmit={async (event) => {
        event.preventDefault();

        // Capturar ANTES de limpiar el estado
        const query = inputValue.trim();
        if (!query) return;

        saveSearchToHistory(query);

        const found = searchResults.find(
          (item: any) => (item.upc === query || item?.sku === query)
        );

        // Cerrar backdrop y limpiar ANTES de navegar
        setIsFocusedSearch(false);
        setInputValue("");

        if (found) {
          navigateToSearch(
            buildSearchRoute({
              idProduct: found.idProduct,
              name: found.name,
              categoryId: found.categoryId,
            }),
          );
        } else {
          navigateToSearch(buildSearchRoute({ name: query }));
        }
      }}
    >
      <AutocompleteAny
        disablePortal
        forcePopupIcon
        openOnFocus={true}
        isOptionEqualToValue={(option: any, value: any) =>
          getSearchOptionKey(option) === getSearchOptionKey(value)
        }
        getOptionKey={(option: any) => getSearchOptionKey(option)}
        options={optionsToRender}
        getOptionLabel={(option: any) => {
          if (option.isHistory) return option.query;
          if (option.name) return option.name;
          if (option.upc) return option.upc;
          if (option.sku) return option.sku;
          return "";
        }}
        groupBy={(option: any) =>
          option.isHistory ? "Búsquedas recientes" : "Productos sugeridos"
        }
        filterOptions={
          inputValue.length >= 3 ? (options: any[]) => options : filterOptions
        }
        value={selectedValue}
        onChange={(_: SyntheticEvent, value: any) => {
          if (!value) return;
          if (value.isHistory) {
            // FIX: cerrar ANTES de setInputValue para que el useEffect
            // bidireccional no reabra el backdrop con query.length >= 3
            setIsFocusedSearch(false);
            setInputValue("");
            saveSearchToHistory(value.query);
            navigateToSearch(buildSearchRoute({ name: value.query }));
          } else {
            setSelectedValue(value);
            handleSelect(_, value);
          }
        }}
        inputValue={inputValue}
        onInputChange={(_: SyntheticEvent, value: string, reason: any) => {
          if (reason === "input") setInputValue(value);
        }}
        loading={isSearching}
        slotProps={{
          popper: {
            sx: { zIndex: 10001 },
          },
        }}
        noOptionsText="Sin resultados disponibles"
        sx={{ width: "100%" }}
        PaperComponent={(props: any) => (
          <Paper
            {...props}
            sx={{
              maxHeight: { xs: 320, sm: 420 }, // altura máxima scrollable
              overflowY: "auto",
              boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
              borderRadius: "8px",
              border: "1px solid rgba(0,0,0,0.08)",
            }}
          />
        )}
        renderGroup={(params: any) => (
          <li key={params.key} style={{ listStyle: "none" }}>
            <Typography
              variant="subtitle2"
              sx={{
                px: 2,
                py: 0.75,
                fontWeight: "bold",
                backgroundColor: "rgba(187, 61, 75, 0.05)",
                color: "#BB3D4B",
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              {params.group}
            </Typography>
            <ul style={{ padding: 0, margin: 0, listStyle: "none" }}>
              {params.children}
            </ul>
          </li>
        )}
        renderOption={(props: any, option: any) => {
          const { key: _muiKey, ...restProps } = props;
          const optionKey = getSearchOptionKey(option);

          if (option.isHistory) {
            return (
              <Box
                component="li"
                key={optionKey}
                {...restProps}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                  py: 1,
                  px: 2,
                  "&:hover": {
                    backgroundColor: "rgba(0, 0, 0, 0.04)",
                  },
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    flexGrow: 1,
                    minWidth: 0,
                  }}
                >
                  <span style={{ fontSize: "16px", color: "#6b7280" }}>🕒</span>
                  <Typography
                    variant="body1"
                    sx={{
                      fontSize: "0.95rem",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      color: "text.primary",
                    }}
                  >
                    {option.query}
                  </Typography>
                </Box>
                <span
                  style={{
                    fontSize: "13px",
                    cursor: "pointer",
                    fontWeight: "bold",
                    color: "#9ca3af",
                    padding: "4px 8px",
                    borderRadius: "4px",
                    transition: "color 0.2s, background-color 0.2s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = "#ef4444";
                    e.currentTarget.style.backgroundColor = "rgba(239, 68, 68, 0.08)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = "#9ca3af";
                    e.currentTarget.style.backgroundColor = "transparent";
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    deleteHistoryItem(option.query);
                  }}
                >
                  X
                </span>
              </Box>
            );
          }

          // Tarjeta de sugerencia de producto premium
          return (
            <Box
              component="li"
              key={optionKey}
              {...restProps}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                py: { xs: 1.5, sm: 1 },
                px: { xs: 2, sm: 1.5 },
                minWidth: 0,
                borderBottom: "1px solid rgba(0, 0, 0, 0.04)",
                "&:last-child": {
                  borderBottom: "none",
                },
              }}
            >
              <Avatar
                src={option.image_url?.[0]}
                alt={option.name}
                variant="rounded"
                sx={{
                  width: { xs: 45, sm: 55 },
                  height: { xs: 45, sm: 55 },
                  boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                  border: "1px solid rgba(0,0,0,0.05)",
                }}
              />
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  minWidth: 0,
                  flexGrow: 1,
                }}
              >
                <Typography
                  variant="body1"
                  fontWeight={600}
                  sx={{
                    fontSize: { xs: "0.85rem", sm: "0.95rem" },
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    color: "text.primary",
                  }}
                >
                  {option.name}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{
                    fontSize: { xs: "0.7rem", sm: "0.8rem" },
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {option.description}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontSize: "0.7rem", mt: 0.25 }}
                >
                  SKU: {option.sku}
                </Typography>
              </Box>

              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                  gap: 0.5,
                  flexShrink: 0,
                }}
              >
                <Typography
                  variant="body2"
                  fontWeight={700}
                  color="#BB3D4B"
                  sx={{ fontSize: { xs: "0.85rem", sm: "0.95rem" } }}
                >
                  {formatCurrency(Number(option.price))}
                </Typography>
                <Chip
                  label={option.stock > 0 ? `Stock: ${option.stock}` : "Agotado"}
                  color={option.stock > 0 ? "success" : "error"}
                  size="small"
                  sx={{
                    fontSize: { xs: "0.6rem", sm: "0.7rem" },
                    height: 20,
                  }}
                />
              </Box>
            </Box>
          );
        }}
        renderInput={(params: any) => (
          <TextField
            {...params}
            className="bg-white border-0"
            placeholder="Buscar producto..."
            variant="outlined"
            size="small"
            InputProps={{
              ...params.InputProps,
              endAdornment: (
                <>
                  {params.InputProps.endAdornment}
                  {inputValue && (
                    <InputAdornment position="end">
                      <span
                        style={{
                          fontSize: "18px",
                          cursor: "pointer",
                          fontWeight: "bold",
                          padding: "10px",
                          borderRadius: "10px",
                        }}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setInputValue("");
                          setIsFocusedSearch(false);
                        }}
                      >
                        X
                      </span>
                    </InputAdornment>
                  )}
                </>
              ),
            }}
          />
        )}
      />
      <button
        type="submit"
        style={{
          marginLeft: "2px",
        }}
        className="ml-1 px-2 py-1 bg-[#BB3D4B] text-white rounded transition-colors"
      >
        Buscar
      </button>
    </form>
  );
};

export default SearchProduct;
