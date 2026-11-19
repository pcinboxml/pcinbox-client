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
} from "@mui/material";
import { History, X } from "lucide-react";
import { SyntheticEvent, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import useEnterpriseSearch from "@/app/hooks/useEnterpriseSearch";
import useService from "@/app/services/useService";
import ProductI from "@/app/interfaces/products/product.interface";
import { highlightMatch } from "@/app/utils/searchHighlight";
import { clampSearchQuery, SEARCH_QUERY_MAX_LENGTH } from "@/app/utils/searchNormalization";
import {
  addSearchHistory,
  clearSearchDraft,
  getSearchDraft,
  getSearchHistory,
  setSearchDraft,
} from "@/app/utils/searchStorage";
import { withPreservedOrder } from "@/app/utils/preserveOrder";
import { isActiveCatalogSearchHit } from "@/app/utils/catalogSearchVisibility";
import "./searchProduct.css";

interface SearchProductProps {
  setIsFocusedSearch: (focused: boolean) => void;
}

type HistoryOption = {
  isHistory: true;
  term: string;
  id: string;
};

type SearchOption = ProductI | HistoryOption;

const SearchAutocomplete = Autocomplete as unknown as React.ComponentType<any>;

const isHistoryOption = (option: SearchOption): option is HistoryOption =>
  (option as HistoryOption).isHistory === true;

const buildResultsUrl = (params: {
  idProduct?: string | number;
  name?: string;
  categoryId?: string | number;
  single?: boolean;
}) => {
  const query = new URLSearchParams();

  if (params.idProduct) query.set("idProduct", String(params.idProduct));
  if (params.name) query.set("name", params.name);
  if (params.categoryId) query.set("categoryId", String(params.categoryId));
  if (params.single) query.set("single", "1");

  if (params.single) {
    return `/result-search-category?${query.toString()}`;
  }
  // Listado nuevo: no heredar marca, sucursal ni el resto de filtros.
  query.set("fresh", "1");
  return withPreservedOrder(`/result-search-category?${query.toString()}`);
};

const SearchProductMobile = ({ setIsFocusedSearch }: SearchProductProps) => {
  const { onRouterLink } = useService();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [inputValue, setInputValue] = useState<string>("");
  const [selectedValue, setSelectedValue] = useState<SearchOption | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const skipFocusOverlayRef = useRef(false);

  const enableSearchOverlay = () => {
    if (skipFocusOverlayRef.current) return;
    setIsFocusedSearch(true);
  };

  const clearSearchInput = () => {
    skipFocusOverlayRef.current = true;
    setInputValue("");
    setSelectedValue(null);
    clearSearchDraft();
    setDropdownOpen(false);
    setIsFocusedSearch(false);

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    requestAnimationFrame(() => {
      skipFocusOverlayRef.current = false;
    });
  };

  const { data: searchResultsRaw = [], isLoading } =
    useEnterpriseSearch(inputValue);

  const searchResults = useMemo(() => {
    const seen = new Set<string>();
    return searchResultsRaw
      .filter((item: ProductI) => isActiveCatalogSearchHit(item))
      .filter((item: ProductI) => {
        const id = String(item.idProduct);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
  }, [searchResultsRaw]);

  const historyOptions = useMemo((): HistoryOption[] => {
    void historyVersion;
    const term = inputValue.trim().toLowerCase();
    return getSearchHistory()
      .filter((item) => !term || item.toLowerCase().includes(term))
      .map((item) => ({
        isHistory: true,
        term: item,
        id: `history-${item}`,
      }));
  }, [inputValue, historyVersion]);

  const options: SearchOption[] =
    inputValue.length >= 3 ? searchResults : historyOptions;

  const filterOptions = createFilterOptions({
    stringify: (option: SearchOption) => {
      if (isHistoryOption(option)) return option.term;
      return `${option.name ?? ""} ${option.description ?? ""} ${option.sku ?? ""} ${option.upc ?? ""} ${(option as ProductI & { nameMarca?: string }).nameMarca ?? ""}`;
    },
  });

  useEffect(() => {
    const fromUrl = pathname.startsWith("/result-search-category")
      ? searchParams.get("name") || ""
      : "";
    const draft = fromUrl || getSearchDraft();
    if (draft) {
      setInputValue(clampSearchQuery(draft));
    }
  }, [pathname, searchParams]);

  const getOptionKey = (option: SearchOption) => {
    if (isHistoryOption(option)) return option.id;
    return `product-${option.idProduct}`;
  };

  const persistSearchTerm = (term: string) => {
    const normalized = term.trim();
    if (!normalized) return;
    setSearchDraft(normalized);
    addSearchHistory(normalized);
    setHistoryVersion((prev) => prev + 1);
  };

  const navigateWithTerm = (term: string, singleProduct?: ProductI) => {
    const searchTerm = term.trim();
    persistSearchTerm(searchTerm);
    setInputValue(searchTerm);
    setIsFocusedSearch(false);

    if (singleProduct) {
      onRouterLink(
        buildResultsUrl({
          idProduct: singleProduct.idProduct,
          name: searchTerm || singleProduct.name,
          categoryId: singleProduct.categoryId,
          single: true,
        }),
      );
      return;
    }

    onRouterLink(
      buildResultsUrl({
        name: searchTerm,
      }),
    );
  };

  const handleSelect = (
    _event: SyntheticEvent<Element, Event>,
    value: SearchOption | null,
  ) => {
    if (!value) return;

    setSelectedValue(null);

    if (isHistoryOption(value)) {
      navigateWithTerm(value.term);
      return;
    }

    navigateWithTerm(inputValue.trim() || (value.name ?? ""), value);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const term = inputValue.trim();
    if (!term) return;

    const exactMatch = searchResults.find(
      (item: ProductI) =>
        item.upc?.toLowerCase() === term.toLowerCase() ||
        item.sku?.toLowerCase() === term.toLowerCase(),
    );

    if (exactMatch) {
      navigateWithTerm(term, exactMatch);
    } else {
      navigateWithTerm(term);
    }
  };

  return (
    <form
      style={{ zIndex: "21" }}
      className="flex w-full relative"
      onSubmit={handleSubmit}
    >
      <SearchAutocomplete
        forcePopupIcon={false}
        disableClearable
        clearOnBlur={false}
        open={dropdownOpen}
        options={options}
        getOptionKey={getOptionKey}
        onOpen={() => {
          if (skipFocusOverlayRef.current) return;
          setDropdownOpen(true);
          enableSearchOverlay();
        }}
        onClose={() => {
          setDropdownOpen(false);
          setIsFocusedSearch(false);
        }}
        getOptionLabel={(option: SearchOption) => {
          if (isHistoryOption(option)) return option.term;
          if (option.name) return option.name;
          if (option.upc) return option.upc;
          if (option.sku) return option.sku;
          return "";
        }}
        isOptionEqualToValue={(option: SearchOption, value: SearchOption) => {
          if (isHistoryOption(option) && isHistoryOption(value)) {
            return option.term === value.term;
          }
          if (!isHistoryOption(option) && !isHistoryOption(value)) {
            return String(option.idProduct) === String(value.idProduct);
          }
          return false;
        }}
        filterOptions={(options: any) => options}
        value={selectedValue}
        onChange={(_: SyntheticEvent, value: SearchOption | null) => {
          setSelectedValue(value);
          handleSelect(_, value);
        }}
        inputValue={inputValue}
        onInputChange={(_: SyntheticEvent, value: string, reason: string) => {
          if (reason === "clear") {
            clearSearchInput();
            return;
          }

          // MUI dispara "reset" al hacer blur sin seleccionar opción; no borrar el texto.
          if (reason === "reset") {
            return;
          }

          if (reason === "input") {
            const next = clampSearchQuery(value);
            setInputValue(next);
            setSearchDraft(next);
          }
        }}
        loading={isLoading && inputValue.trim().length >= 3}
        noOptionsText={
          inputValue.trim().length >= 3
            ? "Sin coincidencias con stock disponible"
            : "Sin búsquedas recientes"
        }
        sx={{ width: "100%", flex: 1, minWidth: 0 }}
        slotProps={{
          popper: {
            className: "mobile-global-search-popper",
            placement: "bottom-start",
            modifiers: [
              {
                name: "computeStyles",
                options: {
                  // En móvil el CSS fuerza x=0 (ancho viewport); en tablet sigue el ancla.
                  roundOffsets: ({ x, y }: { x: number; y: number }) => ({
                    x:
                      typeof window !== "undefined" && window.innerWidth <= 767
                        ? 0
                        : Math.round(x),
                    y: Math.round(y),
                  }),
                },
              },
              {
                name: "preventOverflow",
                options: { padding: 0 },
              },
            ],
          },
          paper: {
            className: "mobile-global-search-paper",
            sx: {
              maxHeight: { xs: 300, sm: 400 },
              overflowY: "auto",
            },
          },
        }}
        renderOption={(
          props: React.HTMLAttributes<HTMLLIElement> & { key?: string },
          option: SearchOption,
        ) => {
          const { key: _muiKey, ...optionProps } = props;
          const optionKey = getOptionKey(option);

          if (isHistoryOption(option)) {
            return (
              <Box
                component="li"
                key={optionKey}
                {...optionProps}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  py: { xs: 1.5, sm: 1 },
                  px: { xs: 2, sm: 1 },
                  minWidth: 0,
                }}
              >
                <History size={18} color="#6b7280" />
                <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                  {highlightMatch(option.term, inputValue)}
                </Typography>
                <Chip
                  label="Reciente"
                  size="small"
                  variant="outlined"
                  sx={{ fontSize: "0.65rem", flexShrink: 0 }}
                />
              </Box>
            );
          }

          return (
            <Box
              component="li"
              key={optionKey}
              {...optionProps}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                py: { xs: 2, sm: 1 },
                px: { xs: 2, sm: 1 },
                minWidth: 0,
              }}
            >
              <Avatar
                src={
                  (option as ProductI & { image_url?: string[] }).image_url?.[0] ??
                  option.imageUrl?.[0]
                }
                alt={option.name}
                variant="rounded"
                sx={{ width: { xs: 40, sm: 50 }, height: { xs: 40, sm: 50 } }}
              />
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  minWidth: 0,
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <Typography
                  variant="body1"
                  fontWeight={500}
                  sx={{
                    fontSize: { xs: "0.9rem", sm: "1rem" },
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {highlightMatch(option.name, inputValue)}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{
                    fontSize: { xs: "0.75rem", sm: "0.875rem" },
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {highlightMatch(option.description, inputValue)}
                </Typography>
                {(option.sku || option.upc) && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: "0.7rem" }}
                  >
                    {option.sku ? `SKU: ${option.sku}` : ""}
                    {option.sku && option.upc ? " ┬À " : ""}
                    {option.upc ? `UPC: ${option.upc}` : ""}
                  </Typography>
                )}
              </Box>
              <Chip
                label={`Stock: ${option.stock}`}
                color="success"
                size="small"
                sx={{
                  ml: "auto",
                  fontSize: { xs: "0.65rem", sm: "0.75rem" },
                  flexShrink: 0,
                }}
              />
            </Box>
          );
        }}
        renderInput={(params: any) => (
          <TextField
            {...params}
            className="mobile-search-field"
            placeholder="Buscar producto..."
            variant="outlined"
            inputProps={{
              ...params.inputProps,
              maxLength: SEARCH_QUERY_MAX_LENGTH,
            }}
            size="small"
            onFocus={() => enableSearchOverlay()}
            sx={{
              "& .MuiOutlinedInput-root": {
                backgroundColor: "var(--app-input-bg)",
                color: "var(--app-text)",
                "& fieldset": {
                  borderColor: "var(--app-border-strong)",
                  borderWidth: "1.5px",
                },
                "&:hover fieldset": {
                  borderColor: "var(--app-brand)",
                },
                "&.Mui-focused fieldset": {
                  borderColor: "var(--app-brand)",
                },
              },
              "& .MuiInputBase-input::placeholder": {
                color: "var(--app-text-muted)",
                opacity: 1,
              },
            }}
            InputProps={{
              ...params.InputProps,
              endAdornment: (
                <>
                  {inputValue ? (
                    <InputAdornment
                      position="end"
                      className="search-clear-adornment"
                    >
                      <button
                        type="button"
                        aria-label="Limpiar búsqueda"
                        className="search-clear-btn"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                        }}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          clearSearchInput();
                        }}
                      >
                        <X size={14} strokeWidth={2.25} />
                      </button>
                    </InputAdornment>
                  ) : null}
                </>
              ),
            }}
          />
        )}
      />
      <button
        type="submit"
        style={{ marginLeft: "2px" }}
        className="ml-1 px-2 py-1 bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] rounded transition-colors"
      >
        Buscar
      </button>
    </form>
  );
};

export default SearchProductMobile;
