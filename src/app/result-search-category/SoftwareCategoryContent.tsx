"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import EmptyState from "../components/emptyState/EmptyState";
import { Alert, CircularProgress } from "@mui/material";
import { LayoutGrid, Rows } from "lucide-react";
import FilterSearchField from "../components/filterSearchClear/FilterSearchClear";
import { MdArrowDropDown, MdFilterList } from "react-icons/md";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import ProductI from "../interfaces/products/product.interface";
import Card from "../components/card/Card";
import PaginationSection from "../components/pagination/PaginationSection";
import RectangularProductCard from "../components/rectangularProductCard/RectangularProductCard";
import useProveedores from "../services/proveedores/useProveedores";
import { lockPageScroll } from "../components/modal/modalScrollLock";
import {
  LIST_RESULTS_HEADER_ID,
  scrollAppToListPaginationTop,
} from "../utils/scrollUtils";
import styles from "./result-search-category.module.css";
import "../principal/principal.css";
import { clampSearchQuery, normalizeSearchTerm, SEARCH_QUERY_MAX_LENGTH } from "@/app/utils/searchNormalization";
import useDebounced from "@/app/hooks/useDebounced";
import { useStickySidebarMaxHeight } from "@/app/hooks/useStickySidebarMaxHeight";
import { useBodyClass } from "@/app/hooks/useBodyClass";
import BodyPortal from "@/app/components/bodyPortal/BodyPortal";
import MaybeBodyPortal from "@/app/components/bodyPortal/MaybeBodyPortal";
import { useMaxWidth } from "@/app/hooks/useMaxWidth";
import {
  formatCategoryResultsLabel,
  isDirectCategoryBrowse,
} from "../utils/categoryBrowseMode";
import { subscribeCatalogLiveSync } from "../utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "../utils/catalogLiveSync.utils";
type LicenseType = "windows" | "antivirus" | "office";
type SoftwareFilters = { search: string; marcaId: string; order: string };
type Brand = { idMarca: number; name: string };
type SectionStatus = {
  loading: boolean;
  error: string;
  count: number;
};

const blocks: Array<{
  type: LicenseType;
  label: string;
  pageKey: string;
}> = [
  { type: "windows", label: "Licencias Windows", pageKey: "windowsPage" },
  { type: "antivirus", label: "Licencias Antivirus", pageKey: "antivirusPage" },
  { type: "office", label: "Paquetería Office", pageKey: "officePage" },
];
const LEGACY_PAGE_KEYS = blocks.map((block) => block.pageKey);
const PAGE_KEY = "softwarePage";
/** Alineado al tope del server (`MAX_PAGE_SIZE = 50`). */
const FETCH_PAGE_SIZE = 50;
const UI_PAGE_SIZE = 12;

function sortSoftwareProducts(
  products: ProductI[],
  order: string,
): ProductI[] {
  const sorted = [...products];
  sorted.sort((a, b) => {
    const priceA = Number(a.price) || 0;
    const priceB = Number(b.price) || 0;
    const idA = Number(a.idProduct) || 0;
    const idB = Number(b.idProduct) || 0;

    if (order === "1") {
      if (priceB !== priceA) return priceB - priceA;
      return idB - idA;
    }
    if (order === "2") {
      if (priceA !== priceB) return priceA - priceB;
      return idB - idA;
    }
    // Predeterminado: más recientes primero
    return idB - idA;
  });
  return sorted;
}

async function fetchAllSoftwareLicensesForType(
  requestGetProveedor: (url: string) => Promise<any>,
  type: LicenseType,
  label: string,
  filters: SoftwareFilters,
  isCancelled?: () => boolean,
): Promise<{ type: LicenseType; products: ProductI[]; count: number; error: string }> {
  try {
    const all: ProductI[] = [];
    let page = 1;
    let totalPages = 1;
    let totalRows = 0;

    while (page <= totalPages) {
      if (isCancelled?.()) {
        return { type, products: [], count: 0, error: "" };
      }

      const query = new URLSearchParams({
        type,
        page: String(page),
        limit: String(FETCH_PAGE_SIZE),
      });
      if (filters.search) query.set("search", filters.search);
      if (filters.marcaId) query.set("marcaId", filters.marcaId);
      if (filters.order) query.set("order", filters.order);

      const response = await requestGetProveedor(
        `/getSoftwareLicenses?${query.toString()}`,
      );
      if (isCancelled?.()) {
        return { type, products: [], count: 0, error: "" };
      }

      const batch = (response.data?.data ?? []) as ProductI[];
      const pagination = response.data?.pagination;
      totalRows = Number(pagination?.totalRows ?? batch.length);
      totalPages = Number(pagination?.totalPages ?? 0);

      if (totalRows <= 0 || batch.length === 0) break;

      all.push(...batch);

      // Si el server no manda totalPages, avanzar mientras llegue página llena.
      if (!pagination?.totalPages) {
        if (batch.length < FETCH_PAGE_SIZE) break;
        totalPages = page + 1;
      }

      page += 1;
      if (page > 40) break;
    }

    return {
      type,
      products: all,
      count: totalRows || all.length,
      error: "",
    };
  } catch {
    if (isCancelled?.()) {
      return { type, products: [], count: 0, error: "" };
    }
    return {
      type,
      products: [],
      count: 0,
      error: `No fue posible cargar ${label.toLowerCase()}.`,
    };
  }
}

/**
 * Listado unificado de Software (square + rectangular).
 * Aplica search / marca / order como el resto de categorías, sin afectarlas.
 */
function SoftwareProductsPanel({
  filters,
  viewMode,
  onStatusChange,
}: {
  filters: SoftwareFilters;
  viewMode: "square" | "rectangular";
  onStatusChange: (type: LicenseType, status: SectionStatus) => void;
}) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { requestGetProveedor } = useProveedores();
  const page = Math.max(1, Number(searchParams.get(PAGE_KEY)) || 1);
  const [products, setProducts] = useState<ProductI[]>([]);
  const [loading, setLoading] = useState(true);
  const sectionAnchorId = "software-products";

  useEffect(() => {
    let active = true;
    const isCancelled = () => !active;
    setLoading(true);

    for (const block of blocks) {
      onStatusChange(block.type, { loading: true, error: "", count: 0 });
    }

    void Promise.all(
      blocks.map((block) =>
        fetchAllSoftwareLicensesForType(
          requestGetProveedor,
          block.type,
          block.label,
          filters,
          isCancelled,
        ),
      ),
    )
      .then((results) => {
        if (!active) return;
        const merged: ProductI[] = [];
        const seen = new Set<string>();

        for (const result of results) {
          onStatusChange(result.type, {
            loading: false,
            error: result.error,
            count: result.count,
          });
          for (const product of result.products) {
            const key = String(product.idProduct);
            if (seen.has(key)) continue;
            seen.add(key);
            merged.push(product);
          }
        }

        setProducts(sortSoftwareProducts(merged, filters.order));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.marcaId, filters.order, filters.search]);

  useEffect(() => {
    return subscribeCatalogLiveSync(({ updates }) => {
      setProducts((prev) =>
        prev.map((item) => applyCatalogLiveUpdates(item, updates)),
      );
    });
  }, []);

  const orderedProducts = useMemo(
    () => sortSoftwareProducts(products, filters.order),
    [filters.order, products],
  );

  const totalPages = Math.max(
    1,
    Math.ceil(orderedProducts.length / UI_PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages);
  const pageProducts = orderedProducts.slice(
    (safePage - 1) * UI_PAGE_SIZE,
    safePage * UI_PAGE_SIZE,
  );

  const changePage = (_event: React.ChangeEvent<unknown>, nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage === 1) params.delete(PAGE_KEY);
    else params.set(PAGE_KEY, String(nextPage));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  if (loading || pageProducts.length === 0) return null;

  return (
    <section
      id={sectionAnchorId}
      className="product-section-anchor"
      style={{ marginBottom: 32 }}
    >
      <PaginationSection
        count={totalPages}
        page={safePage}
        onChange={changePage}
        anchorId={`${sectionAnchorId}-list`}
        scrollAnchorId={LIST_RESULTS_HEADER_ID}
        listClassName={
          viewMode === "square"
            ? `${styles.productsGrid} ${styles.softwareSquareGrid}`
            : styles.productsList
        }
      >
        {pageProducts.map((product) =>
          viewMode === "square" ? (
            <Card key={product.idProduct} product={product} />
          ) : (
            <RectangularProductCard
              key={product.idProduct}
              product={product}
              setProducts={setProducts}
            />
          ),
        )}
      </PaginationSection>
    </section>
  );
}

export default function SoftwareCategoryContent() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { requestGetProveedor } = useProveedores();
  const searchParam = searchParams.get("search") || "";
  const marcaId = searchParams.get("marca") || "";
  const order = searchParams.get("order") || "";
  const categoryId = searchParams.get("categoryId") || "";
  const nameParam = searchParams.get("name") || "";
  const showDirectCategoryResultsLabel = isDirectCategoryBrowse({
    categoryId,
    name: nameParam,
  });
  const [searchText, setSearchText] = useState(searchParam);
  const debouncedSearchText = useDebounced(searchText, 350);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [brandError, setBrandError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  useStickySidebarMaxHeight(sidebarRef);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  useBodyClass("filter-drawer-open", sidebarOpen);
  useBodyClass("sort-sheet-open", sortMenuOpen);
  const isMobileFilters = useMaxWidth(1199);

  type SidebarFilterDraft = { marcaId: string; searchText: string };
  const [filterDraft, setFilterDraft] = useState<SidebarFilterDraft | null>(
    null,
  );
  const [applyingFilters, setApplyingFilters] = useState(false);
  const applyingFiltersTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const deferFilters = isMobileFilters && filterDraft !== null;
  const uiMarcaId = deferFilters ? filterDraft.marcaId : marcaId;
  const uiSearchText = deferFilters ? filterDraft.searchText : searchText;

  const [viewMode, setViewMode] = useState<"rectangular" | "square">("square");
  const [sectionStatus, setSectionStatus] = useState<
    Record<LicenseType, SectionStatus>
  >({
    windows: { loading: true, error: "", count: 0 },
    antivirus: { loading: true, error: "", count: 0 },
    office: { loading: true, error: "", count: 0 },
  });

  useEffect(() => {
    const savedMode = localStorage.getItem("viewMode");
    if (savedMode === "rectangular" || savedMode === "square") {
      setViewMode(savedMode);
    }
  }, []);

  const replaceParams = (
    updates: Record<string, string>,
    resetPages = true,
    options?: { scroll?: boolean },
  ) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    if (resetPages) {
      LEGACY_PAGE_KEYS.forEach((key) => params.delete(key));
      params.delete(PAGE_KEY);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    if (resetPages && options?.scroll !== false) {
      scrollAppToListPaginationTop(LIST_RESULTS_HEADER_ID, { force: true });
    }
  };

  const openFilterSidebar = () => {
    if (isMobileFilters) {
      setFilterDraft({ marcaId, searchText });
    }
    setSidebarOpen(true);
  };

  const closeFilterSidebar = () => {
    setFilterDraft(null);
    setSidebarOpen(false);
  };

  const pulseApplyingFilters = () => {
    if (!isMobileFilters) return;
    setApplyingFilters(true);
    if (applyingFiltersTimerRef.current) {
      clearTimeout(applyingFiltersTimerRef.current);
    }
    applyingFiltersTimerRef.current = setTimeout(() => {
      setApplyingFilters(false);
      applyingFiltersTimerRef.current = null;
    }, 400);
  };

  const applyFilterSidebar = () => {
    if (!isMobileFilters) {
      setSidebarOpen(false);
      return;
    }

    if (filterDraft) {
      const normalized = normalizeSearchTerm(filterDraft.searchText).trim();
      const nextSearch = normalized.length >= 3 ? normalized : "";
      setSearchText(filterDraft.searchText);
      replaceParams({
        marca: filterDraft.marcaId,
        search: nextSearch,
      });
    }
    setFilterDraft(null);
    setSidebarOpen(false);
    pulseApplyingFilters();
  };

  const setUiSearchText = (value: string) => {
    const next = clampSearchQuery(value);
    if (deferFilters) {
      setFilterDraft((d) => (d ? { ...d, searchText: next } : d));
    } else {
      setSearchText(next);
    }
  };

  const setUiMarcaId = (value: string) => {
    if (deferFilters) {
      setFilterDraft((d) => (d ? { ...d, marcaId: value } : d));
    } else {
      replaceParams({ marca: value });
    }
  };

  useEffect(() => {
    setSearchText(clampSearchQuery(searchParam));
  }, [searchParam]);

  useEffect(() => {
    const normalized = normalizeSearchTerm(debouncedSearchText).trim();
    const nextSearch = normalized.length >= 3 ? normalized : "";
    const current = normalizeSearchTerm(searchParam).trim();
    if (nextSearch === current || (nextSearch === "" && !searchParam)) return;
    replaceParams({ search: nextSearch }, true, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParam, debouncedSearchText]);

  useEffect(() => {
    let active = true;
    setBrandError("");
    void requestGetProveedor("/getSoftwareLicenseFilters")
      .then((response) => {
        if (active) setBrands(response.data?.data ?? []);
      })
      .catch(() => {
        if (active) setBrandError("No fue posible cargar las marcas.");
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sidebarOpen && !sortMenuOpen) return;
    return lockPageScroll();
  }, [sidebarOpen, sortMenuOpen]);

  useEffect(() => {
    return () => {
      if (applyingFiltersTimerRef.current) {
        clearTimeout(applyingFiltersTimerRef.current);
      }
    };
  }, []);

  const resetFilters = () => {
    // Reset siempre aplica de inmediato (también en móvil/tablet).
    setSearchText("");
    replaceParams({ search: "", marca: "", order: "" });
    setFilterDraft(null);
    setSidebarOpen(false);
    setSortMenuOpen(false);
    if (isMobileFilters) {
      pulseApplyingFilters();
    }
  };

  const handleStatusChange = (type: LicenseType, status: SectionStatus) => {
    setSectionStatus((previous) => ({ ...previous, [type]: status }));
  };

  const filters = {
    search: (() => {
      const normalized = normalizeSearchTerm(searchParam).trim();
      return normalized.length >= 3 ? normalized : "";
    })(),
    marcaId,
    order,
  };
  const hasAppliedFilters = Boolean(searchParam || marcaId || order);
  const hasFilters =
    hasAppliedFilters ||
    (deferFilters &&
      Boolean(filterDraft?.marcaId || filterDraft?.searchText.trim()));
  const isLoading = Object.values(sectionStatus).some((item) => item.loading);
  const loadErrors = Object.values(sectionStatus)
    .map((item) => item.error)
    .filter(Boolean);
  const totalProducts = useMemo(
    () =>
      Object.values(sectionStatus).reduce(
        (sum, item) => sum + Number(item.count || 0),
        0,
      ),
    [sectionStatus],
  );
  const showInitialLoading =
    applyingFilters || (isLoading && totalProducts === 0);
  const showEmpty =
    !applyingFilters &&
    !isLoading &&
    totalProducts === 0 &&
    loadErrors.length === 0;
  // Sin catálogo: ocultar filtros. Si hay filtros activos y 0 resultados, se mantienen para resetear.
  const hideFilters = showEmpty && !hasFilters;

  return (
    <section className={styles.section} data-testid="software-category">
      {!hideFilters ? (
        <div className={styles.mobileBottomBar} data-list-sticky-filters>
          <button
            className={styles.mobileBottomBtn}
            onClick={() => setSortMenuOpen(true)}
            data-testid="software-mobile-sort"
          >
            <MdArrowDropDown size={24} className={styles.mobileSortIcon} />
            <span className={styles.mobileSortLabel}>Ordenar</span>
          </button>
          <div className={styles.mobileBottomDivider} />
          <button
            type="button"
            className={`${styles.mobileBottomBtn}${hasAppliedFilters ? ` ${styles.mobileBottomBtnHasFilters}` : ""}`}
            onClick={openFilterSidebar}
            data-testid="software-mobile-filter"
            aria-label={
              hasAppliedFilters ? "Filtrar (filtros activos)" : "Filtrar"
            }
          >
            <MdFilterList size={24} />
            <span>Filtrar</span>
            {hasAppliedFilters ? (
              <span className={styles.filterActiveDot} aria-hidden />
            ) : null}
          </button>
        </div>
      ) : null}

      <div
        className={`mt-2 w-full ${styles.mainGrid}${
          hideFilters ? ` ${styles.mainGridNoSidebar}` : ""
        }`}
      >
        {!hideFilters && sortMenuOpen ? (
          <BodyPortal>
            <div
              className={styles.mobileSortOverlay}
              onClick={() => setSortMenuOpen(false)}
            />
            <div className={styles.mobileSortMenu} role="dialog" aria-label="Ordenar por">
              <div className={styles.mobileSortMenuHeader}>
                <span className={styles.mobileSortMenuTitle}>
                  Ordenar por
                </span>
                <button
                  type="button"
                  onClick={() => setSortMenuOpen(false)}
                  className={styles.mobileSortMenuClose}
                  aria-label="Cerrar"
                >
                  &times;
                </button>
              </div>
              <ul className={styles.mobileSortMenuList}>
                {[
                  { label: "Mayor Precio", value: "1" },
                  { label: "Menor Precio", value: "2" },
                ].map((opt) => (
                  <li key={opt.value}>
                    <button
                      type="button"
                      className={`${styles.mobileSortMenuOption} ${
                        order === opt.value
                          ? styles.mobileSortMenuOptionActive
                          : ""
                      }`}
                      onClick={() => {
                        replaceParams({ order: opt.value });
                        setSortMenuOpen(false);
                      }}
                    >
                      {opt.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </BodyPortal>
        ) : null}

        {!hideFilters ? (
        <MaybeBodyPortal enabled={isMobileFilters}>
        {sidebarOpen ? (
          <div
            className={`${styles.sidebarOverlay} ${styles.overlayOpen}`}
            onClick={closeFilterSidebar}
          />
        ) : null}
        <aside
          ref={sidebarRef}
          className={`${styles.sidebar} ${
            sidebarOpen ? styles.sidebarOpen : ""
          }`}
          aria-label="Filtros de software"
          data-testid="software-sidebar"
        >
          <div className={styles.sidebarMobileOnlyContent}>
            <div
              style={{
                position: "relative",
                width: "100%",
                marginBottom: "16px",
              }}
            >
              <FilterSearchField
                value={uiSearchText}
                onClear={() => setUiSearchText("")}
              >
              <input
                type="text"
                placeholder="Buscar en resultados..."
                maxLength={SEARCH_QUERY_MAX_LENGTH}
                onChange={(event) => setUiSearchText(event.currentTarget.value)}
                value={uiSearchText}
                style={{
                  width: "100%",
                  height: "42px",
                  padding: "0 40px 0 38px",
                  borderRadius: "21px",
                  border: "1px solid var(--app-border)",
                  backgroundColor: "var(--app-input-bg)",
                  fontSize: "14px",
                  outline: "none",
                  color: "var(--app-text)",
                  transition: "all 0.2s",
                  boxSizing: "border-box",
                }}
              />
              </FilterSearchField>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                className="text-[var(--app-text-subtle)]"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  position: "absolute",
                  left: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  pointerEvents: "none",
                }}
              >
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </div>
            <div
              className={styles.viewModeToggle}
              style={{ marginTop: 8, display: "flex", gap: 8 }}
            >
              <button
                type="button"
                className={`${styles.toggleBtn} ${
                  viewMode === "square" ? styles.toggleBtnActive : ""
                }`}
                onClick={() => {
                  setViewMode("square");
                  localStorage.setItem("viewMode", "square");
                }}
                aria-label="Vista cuadrícula"
              >
                <LayoutGrid size={18} />
              </button>
              <button
                type="button"
                className={`${styles.toggleBtn} ${
                  viewMode === "rectangular" ? styles.toggleBtnActive : ""
                }`}
                onClick={() => {
                  setViewMode("rectangular");
                  localStorage.setItem("viewMode", "rectangular");
                }}
                aria-label="Vista lista"
              >
                <Rows size={18} />
              </button>
            </div>
            <hr style={{ margin: "16px 0" }} />
          </div>

          {hasFilters && (
            <button
              className={styles.resetFilterBtn}
              onClick={resetFilters}
              data-testid="software-reset-filters"
            >
              Resetear Filtro
              <MdFilterList size={22} />
            </button>
          )}

          <span className={styles.sidebarTitle}>Marcas</span>
          {brandError ? (
            <Alert severity="warning">{brandError}</Alert>
          ) : (
            <ul className={styles.marcaList}>
              {brands
                .filter(
                  (brand) =>
                    brand &&
                    brand.idMarca != null &&
                    !Number.isNaN(brand.idMarca),
                )
                .slice()
                .sort((a, b) =>
                  String(a?.name ?? "").localeCompare(
                    String(b?.name ?? ""),
                    "es",
                    { sensitivity: "base" },
                  ),
                )
                .map((brand) => (
                  <li key={brand.idMarca}>
                    <label
                      htmlFor={`software-marca-${brand.idMarca}`}
                      className={styles.marcaLabel}
                      onClick={(event) => {
                        event.preventDefault();
                        setUiMarcaId(
                          Number(uiMarcaId) === Number(brand.idMarca)
                            ? ""
                            : String(brand.idMarca),
                        );
                      }}
                    >
                      <input
                        type="radio"
                        id={`software-marca-${brand.idMarca}`}
                        name="software-marca"
                        value={brand.idMarca}
                        checked={Number(uiMarcaId) === Number(brand.idMarca)}
                        onChange={() => {}}
                        style={{ pointerEvents: "none" }}
                      />
                      <span className={styles.marcaName}>{brand.name}</span>
                    </label>
                  </li>
                ))}
            </ul>
          )}

          <div className={styles.sidebarMobileFooter}>
            <button
              type="button"
              className={styles.applyFiltersBtn}
              onClick={applyFilterSidebar}
              data-testid="software-apply-filters"
              disabled={applyingFilters}
            >
              {applyingFilters ? "Aplicando..." : "Aplicar filtros"}
            </button>
          </div>
        </aside>
        </MaybeBodyPortal>
        ) : null}

        <div className={styles.mainContent}>
          <h3 id={LIST_RESULTS_HEADER_ID} className={styles.categoryTitle}>
            SOFTWARE
          </h3>
          {showDirectCategoryResultsLabel && totalProducts > 0 ? (
            <p className={styles.categoryProductCount}>
              {formatCategoryResultsLabel(totalProducts, "Software")}
            </p>
          ) : null}

          {!hideFilters ? (
            <>
              <div className={styles.searchBar}>
                <FilterSearchField
                  value={searchText}
                  onClear={() => setUiSearchText("")}
                >
                <input
                  type="text"
                  placeholder="Buscar..."
                  className={styles.searchInput}
                  maxLength={SEARCH_QUERY_MAX_LENGTH}
                  onChange={(event) => setUiSearchText(event.currentTarget.value)}
                  value={searchText}
                  data-testid="software-search"
                />
                </FilterSearchField>
                <div className={styles.searchActions}>
                  <div className={styles.viewModeToggle}>
                    <button
                      type="button"
                      className={`${styles.toggleBtn} ${
                        viewMode === "square" ? styles.toggleBtnActive : ""
                      }`}
                      onClick={() => {
                        setViewMode("square");
                        localStorage.setItem("viewMode", "square");
                      }}
                      aria-label="Vista cuadrícula"
                      data-testid="software-view-square"
                    >
                      <LayoutGrid size={18} />
                    </button>
                    <button
                      type="button"
                      className={`${styles.toggleBtn} ${
                        viewMode === "rectangular" ? styles.toggleBtnActive : ""
                      }`}
                      onClick={() => {
                        setViewMode("rectangular");
                        localStorage.setItem("viewMode", "rectangular");
                      }}
                      aria-label="Vista lista"
                      data-testid="software-view-rectangular"
                    >
                      <Rows size={18} />
                    </button>
                  </div>

                  <div className={styles.sortWrapper}>
                    <span className={styles.sortLabel}>Ordenar por:</span>
                    <select
                      className={`form-select ${styles.sortSelect}`}
                      value={order}
                      onChange={(event) =>
                        replaceParams({ order: event.target.value })
                      }
                      data-testid="software-order"
                    >
                      <option value="" disabled>
                        Selecciona una opción
                      </option>
                      <option value="1">Mayor precio</option>
                      <option value="2">Menor precio</option>
                    </select>
                  </div>
                </div>
              </div>
              <hr />
            </>
          ) : null}

          {showInitialLoading && (
            <div
              style={{
                display: "grid",
                placeItems: "center",
                padding: "48px 16px",
                color: "var(--app-text-muted)",
              }}
              data-testid="software-loading"
            >
              <CircularProgress size={28} />
              <p style={{ marginTop: 10 }}>Cargando productos...</p>
            </div>
          )}

          {loadErrors.length > 0 && !isLoading && totalProducts === 0 && (
            <Alert severity="error" style={{ marginBottom: 16 }}>
              {loadErrors[0]}
            </Alert>
          )}

          {showEmpty && (
            <EmptyState
              testId="software-empty"
              title={
                hasFilters
                  ? "Sin resultados con estos filtros"
                  : "Sin productos disponibles"
              }
              description={
                hasFilters
                  ? "Prueba con otros filtros o restablece la búsqueda."
                  : "No hay productos de software disponibles en este momento."
              }
              icon="search"
              action={
                hasFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "var(--app-brand)",
                      fontWeight: 700,
                      cursor: "pointer",
                      textDecoration: "underline",
                    }}
                  >
                    Resetear filtro
                  </button>
                ) : undefined
              }
            />
          )}

          {!applyingFilters ? (
            <SoftwareProductsPanel
              filters={filters}
              viewMode={viewMode}
              onStatusChange={handleStatusChange}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
