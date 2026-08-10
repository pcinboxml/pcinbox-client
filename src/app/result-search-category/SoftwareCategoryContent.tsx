"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, CircularProgress } from "@mui/material";
import { LayoutGrid, Rows } from "lucide-react";
import { MdArrowDropDown, MdFilterList } from "react-icons/md";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import ProductI from "../interfaces/products/product.interface";
import Card from "../components/card/Card";
import PaginationSection from "../components/pagination/PaginationSection";
import { useProductSectionPaginationScroll } from "../components/pagination/usePaginationScroll";
import RectangularProductCard from "../components/rectangularProductCard/RectangularProductCard";
import useProveedores from "../services/proveedores/useProveedores";
import styles from "./result-search-category.module.css";
import "../principal/principal.css";

type LicenseType = "windows" | "antivirus" | "office";
type SoftwareFilters = { search: string; marcaId: string; order: string };
type Pagination = {
  page: number;
  pageSize: number;
  totalRows: number;
  totalPages: number;
};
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
const PAGE_KEYS = blocks.map((block) => block.pageKey);
const SQUARE_PAGE_KEY = "softwarePage";
const SQUARE_PAGE_SIZE = 12;

/** Vista cuadrícula unificada (como el resto de categorías): un solo grid. */
function SoftwareSquareGrid({
  filters,
  onStatusChange,
}: {
  filters: SoftwareFilters;
  onStatusChange: (type: LicenseType, status: SectionStatus) => void;
}) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { requestGetProveedor } = useProveedores();
  const page = Math.max(1, Number(searchParams.get(SQUARE_PAGE_KEY)) || 1);
  const [products, setProducts] = useState<ProductI[]>([]);
  const [loading, setLoading] = useState(true);
  const sectionAnchorId = "software-square-grid";

  useProductSectionPaginationScroll(
    sectionAnchorId,
    page,
    !loading && products.length > 0,
  );

  useEffect(() => {
    let active = true;
    setLoading(true);

    for (const block of blocks) {
      onStatusChange(block.type, { loading: true, error: "", count: 0 });
    }

    void Promise.all(
      blocks.map(async (block) => {
        const query = new URLSearchParams({
          type: block.type,
          page: "1",
          limit: "100",
        });
        if (filters.search) query.set("search", filters.search);
        if (filters.marcaId) query.set("marcaId", filters.marcaId);
        if (filters.order) query.set("order", filters.order);

        try {
          const response = await requestGetProveedor(
            `/getSoftwareLicenses?${query.toString()}`,
          );
          const nextProducts = (response.data?.data ?? []) as ProductI[];
          const totalRows = Number(
            response.data?.pagination?.totalRows ?? nextProducts.length,
          );
          return {
            type: block.type,
            products: nextProducts,
            count: totalRows,
            error: "",
          };
        } catch {
          return {
            type: block.type,
            products: [] as ProductI[],
            count: 0,
            error: `No fue posible cargar ${block.label.toLowerCase()}.`,
          };
        }
      }),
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

        setProducts(merged);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.marcaId, filters.order, filters.search]);

  const totalPages = Math.max(1, Math.ceil(products.length / SQUARE_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageProducts = products.slice(
    (safePage - 1) * SQUARE_PAGE_SIZE,
    safePage * SQUARE_PAGE_SIZE,
  );

  const changePage = (_event: React.ChangeEvent<unknown>, nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage === 1) params.delete(SQUARE_PAGE_KEY);
    else params.set(SQUARE_PAGE_KEY, String(nextPage));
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
        listClassName={`${styles.productsGrid} ${styles.softwareSquareGrid}`}
      >
        {pageProducts.map((product) => (
          <Card key={product.idProduct} product={product} />
        ))}
      </PaginationSection>
    </section>
  );
}

function SoftwareLicenseSection({
  type,
  label,
  pageKey,
  filters,
  onStatusChange,
}: (typeof blocks)[number] & {
  filters: SoftwareFilters;
  onStatusChange: (type: LicenseType, status: SectionStatus) => void;
}) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { requestGetProveedor } = useProveedores();
  const page = Math.max(1, Number(searchParams.get(pageKey)) || 1);
  const [products, setProducts] = useState<ProductI[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page,
    pageSize: 8,
    totalRows: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const sectionAnchorId = `software-${type}`;

  useProductSectionPaginationScroll(
    sectionAnchorId,
    page,
    !loading && !error && products.length > 0,
  );

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({
      type,
      page: String(page),
      limit: "8",
    });
    if (filters.search) query.set("search", filters.search);
    if (filters.marcaId) query.set("marcaId", filters.marcaId);
    if (filters.order) query.set("order", filters.order);

    setLoading(true);
    setError("");
    onStatusChange(type, { loading: true, error: "", count: 0 });
    void requestGetProveedor(`/getSoftwareLicenses?${query.toString()}`)
      .then((response) => {
        if (!active) return;
        const nextProducts = response.data?.data ?? [];
        const nextPagination =
          response.data?.pagination ?? {
            page,
            pageSize: 8,
            totalRows: 0,
            totalPages: 0,
          };
        setProducts(nextProducts);
        setPagination(nextPagination);
        onStatusChange(type, {
          loading: false,
          error: "",
          count: Number(nextPagination.totalRows || nextProducts.length || 0),
        });
      })
      .catch(() => {
        if (!active) return;
        setProducts([]);
        const message = `No fue posible cargar ${label.toLowerCase()}.`;
        setError(message);
        onStatusChange(type, { loading: false, error: message, count: 0 });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // requestGetProveedor / onStatusChange cambian de identidad en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filters.marcaId,
    filters.order,
    filters.search,
    label,
    page,
    type,
  ]);

  const changePage = (_event: React.ChangeEvent<unknown>, nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage === 1) params.delete(pageKey);
    else params.set(pageKey, String(nextPage));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  if (loading || error || products.length === 0) return null;

  return (
    <section
      id={sectionAnchorId}
      className="product-section-anchor"
      style={{ marginBottom: 32 }}
    >
      <PaginationSection
        count={pagination.totalPages}
        page={pagination.page}
        onChange={changePage}
        anchorId={`${sectionAnchorId}-list`}
        listClassName={styles.productsList}
      >
        {products.map((product) => (
          <RectangularProductCard
            key={product.idProduct}
            product={product}
            setProducts={setProducts}
          />
        ))}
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
  const [searchText, setSearchText] = useState(searchParam);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [brandError, setBrandError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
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
  ) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    if (resetPages) {
      PAGE_KEYS.forEach((key) => params.delete(key));
      params.delete(SQUARE_PAGE_KEY);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  useEffect(() => {
    setSearchText(searchParam);
  }, [searchParam]);

  useEffect(() => {
    const normalized = searchText.trim();
    const nextSearch = normalized.length >= 3 ? normalized : "";
    if (nextSearch === searchParam) return;
    const timeout = window.setTimeout(() => {
      replaceParams({ search: nextSearch });
    }, 350);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParam, searchText]);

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
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [sidebarOpen, sortMenuOpen]);

  const resetFilters = () => {
    setSearchText("");
    replaceParams({ search: "", marca: "", order: "" });
    setSidebarOpen(false);
    setSortMenuOpen(false);
  };

  const handleStatusChange = (type: LicenseType, status: SectionStatus) => {
    setSectionStatus((previous) => ({ ...previous, [type]: status }));
  };

  const filters = { search: searchParam, marcaId, order };
  const hasFilters = Boolean(searchParam || marcaId || order);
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
  const showInitialLoading = isLoading && totalProducts === 0;
  const showEmpty = !isLoading && totalProducts === 0 && loadErrors.length === 0;

  return (
    <section className={styles.section} data-testid="software-category">
      <div className={styles.mobileBottomBar}>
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
          className={styles.mobileBottomBtn}
          onClick={() => setSidebarOpen(true)}
          data-testid="software-mobile-filter"
        >
          <MdFilterList size={24} />
          <span>Filtrar</span>
        </button>
      </div>

      <div className={`mt-2 w-full ${styles.mainGrid}`}>
        <div
          className={`${styles.sidebarOverlay} ${
            sidebarOpen ? styles.overlayOpen : ""
          }`}
          onClick={() => setSidebarOpen(false)}
        />

        {sortMenuOpen && (
          <>
            <div
              className={styles.sidebarOverlay}
              style={{ opacity: 1, visibility: "visible", zIndex: 10002 }}
              onClick={() => setSortMenuOpen(false)}
            />
            <div className={styles.mobileSortMenu}>
              <div className={styles.mobileSortMenuHeader}>
                <span
                  style={{
                    fontWeight: 600,
                    fontSize: "18px",
                    color: "#1f2937",
                  }}
                >
                  Ordenar por
                </span>
                <button
                  onClick={() => setSortMenuOpen(false)}
                  style={{
                    background: "transparent",
                    border: "none",
                    fontSize: "24px",
                    cursor: "pointer",
                    color: "#6b7280",
                  }}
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
          </>
        )}

        <aside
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
              <input
                type="text"
                placeholder="Buscar en resultados..."
                onChange={(event) => setSearchText(event.currentTarget.value)}
                value={searchText}
                style={{
                  width: "100%",
                  height: "42px",
                  padding: "0 16px 0 38px",
                  borderRadius: "21px",
                  border: "1px solid #e5e7eb",
                  backgroundColor: "#f9fafb",
                  fontSize: "14px",
                  outline: "none",
                  color: "#374151",
                  transition: "all 0.2s",
                  boxSizing: "border-box",
                }}
              />
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#9ca3af"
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
                .map((brand) => (
                  <li key={brand.idMarca}>
                    <label
                      htmlFor={`software-marca-${brand.idMarca}`}
                      className={styles.marcaLabel}
                      onClick={(event) => {
                        event.preventDefault();
                        replaceParams({
                          marca:
                            Number(marcaId) === Number(brand.idMarca)
                              ? ""
                              : String(brand.idMarca),
                        });
                      }}
                    >
                      <input
                        type="radio"
                        id={`software-marca-${brand.idMarca}`}
                        name="software-marca"
                        value={brand.idMarca}
                        checked={Number(marcaId) === Number(brand.idMarca)}
                        onChange={() => {}}
                        style={{ cursor: "pointer", pointerEvents: "none" }}
                      />
                      <span
                        style={{
                          margin: "0 8px",
                          flex: 1,
                          userSelect: "none",
                        }}
                      >
                        {brand.name}
                      </span>
                    </label>
                  </li>
                ))}
            </ul>
          )}
        </aside>

        <div className={styles.mainContent}>
          <h3 className={styles.categoryTitle}>SOFTWARE</h3>

          <div className={styles.searchBar}>
            <input
              type="text"
              placeholder="Buscar..."
              className={styles.searchInput}
              onChange={(event) => setSearchText(event.currentTarget.value)}
              value={searchText}
              data-testid="software-search"
            />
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

          {showInitialLoading && (
            <div
              style={{
                display: "grid",
                placeItems: "center",
                padding: "48px 16px",
                color: "#6b7280",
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
            <Alert severity="info" data-testid="software-empty">
              {hasFilters
                ? "No hay productos con los filtros seleccionados."
                : "No hay productos disponibles en este momento."}
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  style={{
                    marginLeft: 12,
                    border: "none",
                    background: "transparent",
                    color: "#BB3D4B",
                    fontWeight: 700,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  Resetear Filtro
                </button>
              )}
            </Alert>
          )}

          {viewMode === "square" ? (
            <SoftwareSquareGrid
              filters={filters}
              onStatusChange={handleStatusChange}
            />
          ) : (
            blocks.map((block) => (
              <SoftwareLicenseSection
                key={block.type}
                {...block}
                filters={filters}
                onStatusChange={handleStatusChange}
              />
            ))
          )}
        </div>
      </div>
    </section>
  );
}
