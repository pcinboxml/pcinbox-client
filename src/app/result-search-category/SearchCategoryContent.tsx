"use client";

import styles from "./result-search-category.module.css";
import ImageWithFallback from "@/app/components/imageWithFallback/ImageWithFallback";
import EmptyState from "../components/emptyState/EmptyState";
import CatalogPageSkeleton from "../components/skeleton/CatalogPageSkeleton";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import useProveedores from "../services/proveedores/useProveedores";
import useService from "../services/useService";
import ProductImageCarousel from "../components/productImageCarousel/ProductImageCarousel";
import {
  MdArrowDropDown,
  MdAutorenew,
  MdShoppingCart,
  MdFilterList,
} from "react-icons/md";

import useResultSearchCategory from "./useResultSearchCategory";
import { useSearchParams, usePathname } from "next/navigation";
import PaginationComponent from "../components/pagination/PaginationComponent";
import { bannerMatchesCategoryName } from "@/app/lib/categoryBanners";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import BranchStockTooltip from "../components/branchStockTooltip/BranchStockTooltip";
import {
  needsBranchSelector,
  openBranchSelectorModal,
} from "../utils/branchSelectorModal";
import { useSafeSearchParams } from "../hooks/useSafeSearchParams";
import { LayoutGrid, Rows, X } from "lucide-react";
import FilterSearchField from "../components/filterSearchClear/FilterSearchClear";
import ProductRatingSummary from "../components/productRatingSummary/ProductRatingSummary";
import {
  FavoriteActionButton,
  ProductActionButtonsRow,
  ShareActionButton,
} from "../components/productActionButtons/ProductActionButtons";
import { getShareProductUrl } from "../lib/getSiteUrl";
import { clampSearchQuery, normalizeSearchTerm, SEARCH_QUERY_MAX_LENGTH } from "@/app/utils/searchNormalization";
import { parseProductCaracteristicas } from "@/app/utils/safeJsonParse";
import useDebounced from "@/app/hooks/useDebounced";
import { useStickySidebarMaxHeight } from "@/app/hooks/useStickySidebarMaxHeight";
import { useBodyClass } from "@/app/hooks/useBodyClass";
import BodyPortal from "@/app/components/bodyPortal/BodyPortal";
import MaybeBodyPortal from "@/app/components/bodyPortal/MaybeBodyPortal";
import { useMaxWidth } from "@/app/hooks/useMaxWidth";
import { subscribeCatalogLiveSync } from "../utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "../utils/catalogLiveSync.utils";
import { isProductPurchaseDisabled } from "../utils/productPurchaseAvailability";
import {
  formatCategoryResultsLabel,
  isDirectCategoryBrowse,
} from "../utils/categoryBrowseMode";
import {
  MEMORY_TYPE_PROP,
  collectMemoryTypesFromProducts,
  countProductsByMemoryType,
  isRamCategoryName,
  productMatchesMemoryType,
} from "../utils/memoryTypeFilters";
import {
  collectProcessorBrandsFromProducts,
  collectProcessorSocketsFromProducts,
  countProductsByProcessorBrand,
  countProductsByProcessorSocket,
  isMotherboardCategoryName,
  isProcessorCategoryName,
  productMatchesProcessorBrand,
  productMatchesProcessorSocket,
} from "../utils/motherboardFilters";
import { productCatalogText } from "../utils/catalogText";
import { looseIncludes } from "../utils/looseMatch";
import { brandsInProducts, productMatchesBrand } from "../arma-tu-pc-gamer/brandMatch";
import {
  BRANCH_STOCK_FILTER_OPTIONS,
  type BranchStockFilterId,
  countProductsWithBranchStock,
  parseBranchStockFilterIds,
  productMatchesSelectedBranches,
  serializeBranchStockFilterIds,
} from "../utils/branchStockFilters";
import {
  POWER_BACKUP_FILTER_OPTIONS,
  countProductsByPowerBackupKind,
  isPowerBackupCategoryName,
  parsePowerBackupKind,
  productMatchesPowerBackupKind,
  type PowerBackupKind,
} from "../utils/powerBackupFilters";
import {
  collectStorageCapacitiesFromProducts,
  countProductsByStorageCapacity,
  isCapacityFilterCategoryName,
  parseStorageCapacityGb,
  productMatchesStorageCapacity,
} from "../utils/storageCapacityFilters";

function categoryNameFromProduct(product: any): string {
  return String(
    product?.nameCategoria ??
      product?.nameCategory ??
      product?.categoryName ??
      product?.categories?.name ??
      "",
  );
}

function sameCatalogId(product: { idProduct?: string | number } | null | undefined, idProduct: string) {
  return String(product?.idProduct ?? "") === String(idProduct);
}

/** La ficha a veces trae `imageUrl` y la tarjeta del listado lee `image_url`. */
function asResultCard(product: any) {
  if (!product || product.image_url || !product.imageUrl) return product;
  return { ...product, image_url: product.imageUrl };
}

function catalogRowsFrom(resp: any): any[] {
  const rows = resp?.data?.data?.data;
  return Array.isArray(rows) ? rows : [];
}

/**
 * El listado por texto + categoría no siempre incluye la coincidencia
 * (sinónimo, SKU o categoría distinta a la del índice del buscador).
 */
async function loadClickedCatalogProduct(
  idProduct: string,
  requestPostProveedor: (data: any, endPoint: string) => Promise<any>,
  requestGetProveedor: (endpoint: string) => Promise<any>,
) {
  try {
    const byId = await requestPostProveedor(
      { idProduct },
      "/getProductByCategoryIdAndIdProduct",
    );
    const found = catalogRowsFrom(byId).find((product) =>
      sameCatalogId(product, idProduct),
    );
    if (found && !isProductPurchaseDisabled(found)) return asResultCard(found);
  } catch {
    // Sigue la ficha directa.
  }

  try {
    const detail = await requestGetProveedor(`/getProduct/${idProduct}`);
    const product = detail?.data?.data?.data ?? detail?.data?.data;
    if (product && !isProductPurchaseDisabled({ ...product, idProduct: product.idProduct ?? idProduct })) {
      return asResultCard(product);
    }
  } catch {
    // Sin ficha: el listado queda vacío, igual que antes.
  }

  return null;
}

const SearchCategoryContent = () => {
  // Al principio del componente
  //useScrollPosition("scroll-/result-search-category");

  const {
    setDataModal,
    hasToken,
    socketPagos,
    socketServer,
    setDataFavorites,
    dataCategories,
  } = useTheContext();

  const [loadingData, setLoadingData] = useState<boolean>(true);
  /** Loading breve al confirmar filtros desde el drawer (móvil/tablet). */
  const [applyingFilters, setApplyingFilters] = useState(false);
  const applyingFiltersTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const showPageLoading = loadingData || applyingFilters;
  const [loadingToogleFavorite, setLoadingToogleFavorite] = useState<
    Record<number, boolean>
  >({});
  const [filterValue, setFilterValue] = useState<any>("");
  const [viewMode, setViewMode] = useState<"rectangular" | "square">("square");
  const [isMounted, setIsMounted] = useState<boolean>(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  useStickySidebarMaxHeight(sidebarRef);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedMode = localStorage.getItem("viewMode");
      if (savedMode === "rectangular" || savedMode === "square") {
        setViewMode(savedMode);
      }
    }
    setIsMounted(true);
  }, []);

  useEffect(() => {
    return () => {
      if (applyingFiltersTimerRef.current) {
        clearTimeout(applyingFiltersTimerRef.current);
      }
    };
  }, []);
  const { requestPostProveedor, requestGetProveedor } = useProveedores();
  const [dataCopy, setDataCopy] = useState<ProductI[]>([]);
  const [marcas, setMarcas] = useState([]);
  const [marca, setMarca] = useState<any>("");
  const [processorBrand, setProcessorBrand] = useState<"INTEL" | "AMD" | null>(
    null,
  );
  const [processorTipoMemoria, setProcessorTipoMemoria] = useState<string | null>(
    null,
  );

  const [processorSocketProcesador, setProcessorSocketProcesador] = useState<
    string | null
  >(null);
  const [powerBackupKind, setPowerBackupKind] = useState<PowerBackupKind | null>(
    null,
  );
  const [storageCapacityGb, setStorageCapacityGb] = useState<number | null>(
    null,
  );

  const [searchText, setSearchText] = useState<string>("");
  const debouncedSearchText = useDebounced(searchText, 300);
  const [selectedBranches, setSelectedBranches] = useState<
    BranchStockFilterId[]
  >([]);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [sortMenuOpen, setSortMenuOpen] = useState<boolean>(false);
  useBodyClass("filter-drawer-open", sidebarOpen);
  useBodyClass("sort-sheet-open", sortMenuOpen);
  const isMobileFilters = useMaxWidth(1199);
  const [orderBy, setOrderBy] = useState<any>("");

  /** Borrador de filtros en drawer móvil/tablet: solo se aplica con "Aplicar filtros". */
  type SidebarFilterDraft = {
    marca: any;
    processorBrand: "INTEL" | "AMD" | null;
    processorTipoMemoria: string | null;
    processorSocketProcesador: string | null;
    powerBackupKind: PowerBackupKind | null;
    storageCapacityGb: number | null;
    selectedBranches: BranchStockFilterId[];
    searchText: string;
  };
  const [filterDraft, setFilterDraft] = useState<SidebarFilterDraft | null>(
    null,
  );
  const deferFilters = isMobileFilters && filterDraft !== null;
  const uiMarca = deferFilters ? filterDraft.marca : marca;
  const uiProcessorBrand = deferFilters
    ? filterDraft.processorBrand
    : processorBrand;
  const uiProcessorTipoMemoria = deferFilters
    ? filterDraft.processorTipoMemoria
    : processorTipoMemoria;
  const uiProcessorSocketProcesador = deferFilters
    ? filterDraft.processorSocketProcesador
    : processorSocketProcesador;
  const uiPowerBackupKind = deferFilters
    ? filterDraft.powerBackupKind
    : powerBackupKind;
  const uiStorageCapacityGb = deferFilters
    ? filterDraft.storageCapacityGb
    : storageCapacityGb;
  const uiSelectedBranches = deferFilters
    ? filterDraft.selectedBranches
    : selectedBranches;
  const uiSearchText = deferFilters ? filterDraft.searchText : searchText;

  const openFilterSidebar = () => {
    if (isMobileFilters) {
      setFilterDraft({
        marca,
        processorBrand,
        processorTipoMemoria,
        processorSocketProcesador,
        powerBackupKind,
        storageCapacityGb,
        selectedBranches: [...selectedBranches],
        searchText,
      });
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
    // Solo móvil/tablet usan borrador; desktop aplica en vivo y no pasa por aquí.
    if (!isMobileFilters) {
      setSidebarOpen(false);
      return;
    }

    if (filterDraft) {
      setMarca(filterDraft.marca);
      setProcessorBrand(filterDraft.processorBrand);
      setProcessorTipoMemoria(filterDraft.processorTipoMemoria);
      setProcessorSocketProcesador(filterDraft.processorSocketProcesador);
      setPowerBackupKind(filterDraft.powerBackupKind);
      setStorageCapacityGb(filterDraft.storageCapacityGb);
      setSelectedBranches(filterDraft.selectedBranches);
      setSearchText(filterDraft.searchText);
    }
    setFilterDraft(null);
    setSidebarOpen(false);
    pulseApplyingFilters();
  };

  const setUiMarca = (value: any) => {
    if (deferFilters) {
      setFilterDraft((d) => (d ? { ...d, marca: value } : d));
    } else {
      setMarca(value);
    }
  };

  const setUiProcessorBrand = (value: "INTEL" | "AMD" | null) => {
    if (deferFilters) {
      setFilterDraft((d) => (d ? { ...d, processorBrand: value } : d));
    } else {
      setProcessorBrand(value);
    }
  };

  const setUiProcessorTipoMemoria = (value: string | null) => {
    if (deferFilters) {
      setFilterDraft((d) => (d ? { ...d, processorTipoMemoria: value } : d));
    } else {
      setProcessorTipoMemoria(value);
    }
  };

  const setUiProcessorSocketProcesador = (value: string | null) => {
    if (deferFilters) {
      setFilterDraft((d) =>
        d ? { ...d, processorSocketProcesador: value } : d,
      );
    } else {
      setProcessorSocketProcesador(value);
    }
  };

  const setUiPowerBackupKind = (value: PowerBackupKind | null) => {
    if (deferFilters) {
      setFilterDraft((d) => (d ? { ...d, powerBackupKind: value } : d));
    } else {
      setPowerBackupKind(value);
    }
  };

  const setUiStorageCapacityGb = (value: number | null) => {
    if (deferFilters) {
      setFilterDraft((d) => (d ? { ...d, storageCapacityGb: value } : d));
    } else {
      setStorageCapacityGb(value);
    }
  };

  const setUiSearchText = (value: string) => {
    const next = clampSearchQuery(value);
    if (deferFilters) {
      setFilterDraft((d) => (d ? { ...d, searchText: next } : d));
    } else {
      setSearchText(next);
    }
  };

  const {
    formatCurrency,
    onRouterLink,
    updateURL,
    handleToggleFavorites,
    handleShare,
  } = useService();

  const {
    startIndex,
    endIndex,
    page,
    setPage,
    handleChangePage,
    itemsPerPage,
    loadingAddProductCar,
    handleAddProductCart,
    prevPageRef,
    handleComprarAhora,
    banners_x_categoria,
  } = useResultSearchCategory();
  const { get } = useSafeSearchParams();

  const idProduct = get("idProduct");
  const name = get("name");
  const categoryId = get("categoryId");
  const single = get("single");

  const prevFiltersRef = useRef({
    marca,
    processorBrand,
    processorTipoMemoria,
    processorSocketProcesador,
    powerBackupKind,
    storageCapacityGb,
    searchText,
    orderBy,
    selectedBranches,
  });

  // Buscar / Enter trae fresh=1. Los filtros de la visita anterior no deben
  // esconder las coincidencias de este listado nuevo.
  const freshSearch = get("fresh") === "1" && single !== "1";
  if (
    freshSearch &&
    (marca ||
      selectedBranches.length > 0 ||
      processorBrand ||
      processorTipoMemoria ||
      processorSocketProcesador ||
      powerBackupKind ||
      storageCapacityGb ||
      searchText.trim() ||
      page > 1 ||
      filterDraft)
  ) {
    setMarca("");
    setSelectedBranches([]);
    setProcessorBrand(null);
    setProcessorTipoMemoria(null);
    setProcessorSocketProcesador(null);
    setPowerBackupKind(null);
    setStorageCapacityGb(null);
    setSearchText("");
    setPage(1);
    setFilterDraft(null);
    prevFiltersRef.current = {
      marca: "",
      processorBrand: null,
      processorTipoMemoria: null,
      processorSocketProcesador: null,
      powerBackupKind: null,
      storageCapacityGb: null,
      searchText: "",
      orderBy,
      selectedBranches: [],
    };
    prevPageRef.current = 1;
  }

  const toggleBranchFilter = (branchId: BranchStockFilterId) => {
    if (deferFilters) {
      setFilterDraft((d) => {
        if (!d) return d;
        const next = d.selectedBranches.includes(branchId)
          ? d.selectedBranches.filter((id) => id !== branchId)
          : [...d.selectedBranches, branchId];
        return { ...d, selectedBranches: next };
      });
      return;
    }
    setSelectedBranches((prev) =>
      prev.includes(branchId)
        ? prev.filter((id) => id !== branchId)
        : [...prev, branchId],
    );
  };

  /**
   * isRestoringRef — true durante el primer ciclo de efectos tras el montaje.
   * Evita que el efecto "filtros cambiaron → page=1" y el efecto
   * "page cambió → scrollIntoView" se activen cuando el init effect restaura
   * el estado desde los searchParams de la URL (navegación atrás/adelante).
   * Se pone en false al final del init effect, por lo que cualquier cambio
   * posterior es considerado acción del usuario y sí dispara esos efectos.
   */
  const isRestoringRef = useRef(true);
  /** Evita serializar la URL antes de que el restore desde searchParams haga commit. */
  const [urlSyncReady, setUrlSyncReady] = useState(false);
  /** Contexto de búsqueda (id/name/category/single) para resetear page al elegir otra coincidencia sin remount. */
  const prevSearchContextRef = useRef<string | null>(null);
  /** Evita que una búsqueda lenta pise el producto de un clic más nuevo. */
  const catalogRequestRef = useRef(0);

  useEffect(() => {
    if (!(idProduct || name || categoryId)) {
      setDataCopy([]);
      setLoadingData(false);
      return;
    }

    const nextKey = [
      idProduct ?? "",
      name ?? "",
      categoryId ?? "",
      single ?? "",
    ].join("|");
    const prevKey = prevSearchContextRef.current;

    // Misma página Next: al cambiar la query (p. ej. click en coincidencia del
    // buscador) el state de `page` no se reinicia solo → forzar página 1.
    if (prevKey !== null && prevKey !== nextKey) {
      setPage(1);
    }
    prevSearchContextRef.current = nextKey;

    handleGetData();
  }, [idProduct, name, categoryId, single]);
  // useEffect(() => {
  //   const allowedParams = [
  //     "idProduct",
  //     "name",
  //     "categoryId",
  //     // "page",
  //     // "marca",
  //     // "search",
  //     // "order",
  //   ];
  //   const invalidParams = Array.from(searchParams.keys()).filter(
  //     (key) => !allowedParams.includes(key),
  //   );
  //   if (invalidParams.length > 0) return;
  //   handleGetData();
  // }, [searchParams]);

  const handleGetData = async () => {
    const requestId = ++catalogRequestRef.current;
    try {
      setLoadingData(true);
      const resp = await requestPostProveedor(
        { idProduct: idProduct, name: name ? normalizeSearchTerm(name) : undefined, categoryId },
        "/getProductByCategoryIdAndIdProduct",
      );
      if (requestId !== catalogRequestRef.current) return;
      if (resp.status == 200) {
        const payload = resp.data;
        const rows = payload.data.data ?? [];
        let products = rows.filter(
          (product: any) => Number(product?.stock) > 0,
        );

        if (single === "1" && idProduct) {
          const inList = products.find((product: any) =>
            sameCatalogId(product, idProduct),
          );
          const raw = rows.find((product: any) =>
            sameCatalogId(product, idProduct),
          );
          if (inList) {
            products = [inList];
          } else if (raw && !isProductPurchaseDisabled(raw)) {
            products = [asResultCard(raw)];
          } else {
            const clicked = await loadClickedCatalogProduct(
              idProduct,
              requestPostProveedor,
              requestGetProveedor,
            );
            if (requestId !== catalogRequestRef.current) return;
            products = clicked ? [clicked] : [];
          }
        }

        setDataCopy(products);
        setMarcas(payload.data.marcas ?? []);
      }
    } catch (error) {
      // Si el listado combinado falla, igual intentar la coincidencia clickeada.
      // En una búsqueda normal se conserva el listado anterior.
      if (single === "1" && idProduct && requestId === catalogRequestRef.current) {
        const clicked = await loadClickedCatalogProduct(
          idProduct,
          requestPostProveedor,
          requestGetProveedor,
        );
        if (requestId !== catalogRequestRef.current) return;
        if (clicked) setDataCopy([clicked]);
      }
    } finally {
      if (requestId === catalogRequestRef.current) {
        setLoadingData(false);
      }
    }
  };

  const handleOnSelectMarca = (event: ChangeEvent<HTMLInputElement>) => {
    setMarca(Number(event.target.value));
  };

  const handleOnSelectMarcaProcesadorMadre = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const type = event.target.value === "1" ? "INTEL" : "AMD";
    setProcessorBrand(type);
  };

  const handleOnSelectTipoMemoria = (event: ChangeEvent<HTMLInputElement>) => {
    const type = String(event?.target?.value ?? "").trim();
    setProcessorTipoMemoria(type || null);
  };

  const availableMemoryTypes = useMemo(
    () => collectMemoryTypesFromProducts(dataCopy),
    [dataCopy],
  );

  const availableProcessorSockets = useMemo(
    () => collectProcessorSocketsFromProducts(dataCopy),
    [dataCopy],
  );

  const availableProcessorBrands = useMemo(
    () => collectProcessorBrandsFromProducts(dataCopy),
    [dataCopy],
  );

  const listingCategoryName = useMemo(() => {
    const fromCatalog = dataCategories.find(
      (category) => Number(category?.idCategorie) === Number(categoryId),
    )?.name;
    if (fromCatalog) return String(fromCatalog);
    const fromProduct = dataCopy.find((product) => categoryNameFromProduct(product));
    return fromProduct ? categoryNameFromProduct(fromProduct) : "";
  }, [dataCategories, categoryId, dataCopy]);

  const showPowerBackupFilter = isPowerBackupCategoryName(listingCategoryName);
  const showStorageCapacityFilter = isCapacityFilterCategoryName(
    listingCategoryName,
  );

  const availableStorageCapacities = useMemo(
    () =>
      showStorageCapacityFilter
        ? collectStorageCapacitiesFromProducts(dataCopy)
        : [],
    [dataCopy, showStorageCapacityFilter],
  );

  const powerBackupCounts = useMemo(
    () => ({
      regulador: countProductsByPowerBackupKind(dataCopy, "regulador"),
      nobreak: countProductsByPowerBackupKind(dataCopy, "nobreak"),
    }),
    [dataCopy],
  );

  const handleOnSelectSocketProcesador = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const type = String(event?.target?.value ?? "").trim();
    if (type === "1") setProcessorSocketProcesador("AM4");
    else if (type === "2") setProcessorSocketProcesador("AM5");
    else setProcessorSocketProcesador(type || null);
  };

  const visibleProducts = useMemo(() => {
    let filtered = [...dataCopy];

    // Vista de la coincidencia clickeada: el sidebar está oculto, pero marca,
    // sucursal y el texto del filtro siguen en el state de esta misma página.
    // Aplicarlos aquí esconde el producto. El listado normal sí los aplica.
    const brandList = (marcas as { idMarca?: number; name?: string }[] | undefined)?.map(
      (item) => ({ id: Number(item.idMarca), name: String(item.name ?? "") }),
    ).filter((item) => item.id > 0 && item.name) ?? [];
    if (single !== "1" && marca) {
      const selected = brandList.find((item) => item.id === Number(marca));
      filtered = filtered.filter((item: any) =>
        selected
          ? productMatchesBrand(item, selected, brandList)
          : item.marcaId == marca,
      );
    }

    if (single !== "1" && selectedBranches.length > 0) {
      filtered = filtered.filter((item: any) =>
        productMatchesSelectedBranches(item, selectedBranches),
      );
    }

    if (
      single !== "1" &&
      (processorBrand || processorTipoMemoria || processorSocketProcesador)
    ) {
      filtered = filtered.filter((item: any) => {
        const matchBrand = processorBrand
          ? productMatchesProcessorBrand(item, processorBrand)
          : true;

        const matchMemory = processorTipoMemoria
          ? productMatchesMemoryType(item, processorTipoMemoria)
          : true;

        const matchSocket = processorSocketProcesador
          ? productMatchesProcessorSocket(item, processorSocketProcesador)
          : true;

        return matchBrand && matchMemory && matchSocket;
      });
    }

    if (single !== "1" && showPowerBackupFilter && powerBackupKind) {
      filtered = filtered.filter((item: any) =>
        productMatchesPowerBackupKind(item, powerBackupKind),
      );
    }

    if (
      single !== "1" &&
      showStorageCapacityFilter &&
      storageCapacityGb != null
    ) {
      filtered = filtered.filter((item: any) =>
        productMatchesStorageCapacity(item, storageCapacityGb),
      );
    }

    const termSource = searchText.trim() === "" ? "" : debouncedSearchText;
    const term = normalizeSearchTerm(termSource).trim();
    if (single !== "1" && term.length >= 3) {
      filtered = filtered.filter((item: any) => {
        const haystack = normalizeSearchTerm(
          productCatalogText(item),
        );
        return haystack.includes(term) || looseIncludes(productCatalogText(item), term);
      });
    }

    if (orderBy === "1") {
      filtered.sort((a: any, b: any) => Number(b.price) - Number(a.price));
    } else if (orderBy === "2") {
      filtered.sort((a: any, b: any) => Number(a.price) - Number(b.price));
    }

    return filtered;
  }, [
    dataCopy,
    marca,
    marcas,
    selectedBranches,
    processorBrand,
    processorTipoMemoria,
    processorSocketProcesador,
    powerBackupKind,
    showPowerBackupFilter,
    storageCapacityGb,
    showStorageCapacityFilter,
    searchText,
    debouncedSearchText,
    orderBy,
    single,
  ]);

  const paginatedProducts = useMemo(
    () => visibleProducts.slice(startIndex, endIndex),
    [visibleProducts, startIndex, endIndex],
  );

  // Si la página actual ya no existe (el filtro dejó menos resultados),
  // quedarse en la última que sí tiene productos.
  useEffect(() => {
    if (isRestoringRef.current || loadingData) return;
    if (visibleProducts.length === 0) return;

    const totalPages = Math.max(
      1,
      Math.ceil(visibleProducts.length / itemsPerPage),
    );
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [visibleProducts.length, page, itemsPerPage, loadingData]);

  const showDirectCategoryResultsLabel = isDirectCategoryBrowse({
    categoryId,
    name,
  });

  const categoryDisplayName = useMemo(() => {
    if (!categoryId) return "";
    const fromCatalog = dataCategories.find(
      (category) => Number(category.idCategorie) === Number(categoryId),
    )?.name;
    if (fromCatalog) return fromCatalog;
    return visibleProducts.length > 0
      ? String((visibleProducts[0] as ProductI & { nameCategoria?: string }).nameCategoria ?? "")
      : "";
  }, [categoryId, dataCategories, visibleProducts]);

  const isFilterChangeRef = useRef(false);
  /** Escribir en "Buscar..." no debe mover el scroll. */
  const skipScrollForSearchRef = useRef(false);

  // Detectar cambios de filtro INICIADOS POR EL USUARIO y resetear la página.
  // Se omite durante la restauración desde URL (isRestoringRef=true) para evitar
  // que los filtros restaurados al navegar atrás/adelante fuercen page=1.
  useEffect(() => {
    const currentFilters = {
      marca,
      processorBrand,
      processorTipoMemoria,
      processorSocketProcesador,
      powerBackupKind,
      storageCapacityGb,
      searchText: debouncedSearchText,
      orderBy,
      selectedBranches,
    };

    if (isRestoringRef.current) {
      prevFiltersRef.current = currentFilters;
      return;
    }

    const filtersChanged =
      JSON.stringify(currentFilters) !== JSON.stringify(prevFiltersRef.current);

    if (filtersChanged) {
      const previous = prevFiltersRef.current;
      const searchOnly =
        previous.marca === currentFilters.marca &&
        previous.processorBrand === currentFilters.processorBrand &&
        previous.processorTipoMemoria === currentFilters.processorTipoMemoria &&
        previous.processorSocketProcesador ===
          currentFilters.processorSocketProcesador &&
        previous.powerBackupKind === currentFilters.powerBackupKind &&
        previous.storageCapacityGb === currentFilters.storageCapacityGb &&
        previous.orderBy === currentFilters.orderBy &&
        JSON.stringify(previous.selectedBranches) ===
          JSON.stringify(currentFilters.selectedBranches) &&
        previous.searchText !== currentFilters.searchText;

      isFilterChangeRef.current = true;
      if (searchOnly && prevPageRef.current !== 1) {
        skipScrollForSearchRef.current = true;
      }
      setPage(1);
      prevFiltersRef.current = currentFilters;
      // El texto del buscador se filtra en el lugar. El resto de filtros sí ancla.
      if (!searchOnly) {
        import("../utils/scrollUtils").then((mod) =>
          mod.scrollAppToListPaginationTop(mod.LIST_RESULTS_HEADER_ID, {
            force: true,
          }),
        );
      }
    }
  }, [
    marca,
    processorBrand,
    processorTipoMemoria,
    processorSocketProcesador,
    powerBackupKind,
    storageCapacityGb,
    debouncedSearchText,
    orderBy,
    selectedBranches,
  ]);

  // Al cambiar de page: scroll suave al paginado superior (no full top).
  useEffect(() => {
    if (isRestoringRef.current) {
      prevPageRef.current = page;
      return;
    }
    if (prevPageRef.current !== page) {
      const skipForSearch = skipScrollForSearchRef.current;
      skipScrollForSearchRef.current = false;
      isFilterChangeRef.current = false;
      if (!skipForSearch) {
        import("../utils/scrollUtils").then((mod) =>
          mod.scrollAppToListPaginationTop(mod.LIST_RESULTS_HEADER_ID, {
            force: true,
          }),
        );
      }
    }
    prevPageRef.current = page;
  }, [page]);

  useEffect(() => {
    return subscribeCatalogLiveSync(({ updates }) => {
      setDataCopy((prev) =>
        prev.map((item) => applyCatalogLiveUpdates(item, updates)),
      );
    });
  }, []);

  useEffect(() => {
    if (!socketServer.current) return;
    if (!socketPagos.current) return;

    const socket = socketServer.current;

    const handlerUpdateProduct = (data: ProductI) => {
      const updateFn = (prev: any) =>
        prev.map((item: any) => {
          const match = Number(item.idProduct) === Number(data.idProduct);
          return match
            ? {
              ...item,
              name: data.name,
              description: data.description,
              caracteristicas: data.caracteristicas,
              price: Number(data.price).toString(),
              stock: Number(data.stock),
              sku: data.sku,
            }
            : item;
        });
      setDataCopy(updateFn);
    };

    const handlerUpdateProductComponent = (dataSocket: ProductI) => {
      const updateFn = (prev: any) =>
        prev.map((item: any) => {
          const match = Number(item.idProduct) === Number(dataSocket.idProduct);
          return match
            ? {
              ...item,
              name: dataSocket.name,
              description: dataSocket.description,
              caracteristicas: dataSocket.caracteristicas,
              price: Number(dataSocket.price).toString(),
              stock: Number(dataSocket.stock),
              sku: dataSocket.sku,
            }
            : item;
        });
      setDataCopy(updateFn);
      setDataFavorites((prevFavorites) =>
        prevFavorites.map((item: any) => {
          const match = Number(item.productId) == Number(dataSocket.idProduct);
          return match
            ? {
              ...item,
              products: {
                ...item.products,
                stock: Number(dataSocket.stock),
                price: Number(dataSocket.price).toString(),
              },
            }
            : item;
        }),
      );
    };

    const handleUpdatedStock = (
      dataSocket: { idProduct: number; stock: Number }[],
    ) => {
      const updateFn = (prev: any) =>
        prev.map((item: any) => {
          let findIdProduct = dataSocket.find(
            (dSocket) => Number(dSocket.idProduct) === Number(item.idProduct),
          );
          if (findIdProduct) {
            return {
              ...item,
              stock:
                item?.stock == 0
                  ? 0
                  : Number(item?.stock - Number(findIdProduct.stock)),
            };
          }
          return item;
        });
      setDataCopy(updateFn);
    };

    socket.on("updateProductComponent", handlerUpdateProductComponent);
    socket.on("updateProduct", handlerUpdateProduct);
    socketPagos?.current?.on("updatedStock", handleUpdatedStock);

    return () => {
      socket.off("updateProduct", handlerUpdateProduct);
      socket.off("updateProductComponent", handlerUpdateProductComponent);
      socketPagos?.current?.off("updatedStock", handleUpdatedStock);
    };
  }, [socketServer.current, socketPagos?.current]);

  // ── Serializar filtros activos en la URL ─────────────────────────────────
  // En el listado, atrás/adelante restauran página, marca, orden y texto.
  // En el producto elegido no se escriben esos filtros. `updateURL` usa
  // `router.replace` con `scroll:false`.
  useEffect(() => {
    if (isRestoringRef.current || !urlSyncReady) return;

    const hideListingFilters = single === "1" || freshSearch;
    // Mientras el nombre de categoría aún no carga, no quitar params
    // category-specific (si no, el reload borra capacidadGb / tipoEquipo).
    const categoryFiltersReady = Boolean(listingCategoryName);

    updateURL("/result-search-category", {
      // Contexto de búsqueda (claves base — siempre presentes)
      idProduct,
      name,
      categoryId,
      single,
      // Coincidencia elegida o búsqueda nueva: no reescribir los filtros viejos.
      page: hideListingFilters ? undefined : page > 1 ? page : undefined,
      marca: hideListingFilters ? undefined : marca || undefined,
      order: single === "1" ? undefined : filterValue || undefined,
      processorBrand: hideListingFilters ? undefined : processorBrand || undefined,
      tipoMemoria: hideListingFilters ? undefined : processorTipoMemoria || undefined,
      socketProcesador:
        hideListingFilters ? undefined : processorSocketProcesador || undefined,
      tipoEquipo:
        hideListingFilters || (categoryFiltersReady && !showPowerBackupFilter)
          ? undefined
          : powerBackupKind || undefined,
      capacidadGb:
        hideListingFilters || (categoryFiltersReady && !showStorageCapacityFilter)
          ? undefined
          : storageCapacityGb ?? undefined,
      search: hideListingFilters ? undefined : debouncedSearchText || undefined,
      branches:
        hideListingFilters
          ? undefined
          : serializeBranchStockFilterIds(selectedBranches),
    });
  }, [
    page,
    marca,
    filterValue,
    processorBrand,
    processorTipoMemoria,
    processorSocketProcesador,
    powerBackupKind,
    showPowerBackupFilter,
    storageCapacityGb,
    showStorageCapacityFilter,
    listingCategoryName,
    debouncedSearchText,
    selectedBranches,
    idProduct,
    name,
    categoryId,
    single,
    freshSearch,
    urlSyncReady,
  ]);

  // ── Restaurar estado desde URL al montar (o al navegar atrás/adelante) ───
  // Solo se ejecuta UNA VEZ al montar. Lee todos los searchParams de la URL
  // y restaura el estado de filtros, paginación y ordenamiento.
  //
  // IMPORTANTE: Actualiza prevFiltersRef y prevPageRef con los valores
  // restaurados ANTES de que React procese el siguiente ciclo de efectos.
  // Esto evita que los efectos de "filtro cambiado" y "página cambiada"
  // interpreten la restauración como una acción del usuario y reseten el estado.
  useEffect(() => {
    const pageParam = Number(get("page")) || 1;
    const marcaParam = get("marca");
    const orderParam = get("order") || "";
    const processorBrandParam = get("processorBrand") as "INTEL" | "AMD" | null;
    const tipoMemoriaParam = get("tipoMemoria")?.trim() || null;
    const socketProcesadorParam = get("socketProcesador") as string | null;
    const powerBackupParam = parsePowerBackupKind(get("tipoEquipo"));
    const storageCapacityParam = parseStorageCapacityGb(get("capacidadGb"));
    const searchParam = get("search") || "";
    const branchesParam = parseBranchStockFilterIds(get("branches"));
    const openedSingleProduct = get("single") === "1";

    // ── 1. Restaurar state ─────────────────────────────────────────────────
    // Un enlace de producto elegido puede traer filtros de una visita anterior.
    // No restaurarlos: en esa vista no se aplican y confundirían al volver al listado.
    setPage(openedSingleProduct ? 1 : pageParam);
    if (!openedSingleProduct) {
      setMarca(marcaParam ? Number(marcaParam) : "");
      setFilterValue(orderParam);
      setOrderBy(orderParam);
      if (processorBrandParam) setProcessorBrand(processorBrandParam);
      if (tipoMemoriaParam) setProcessorTipoMemoria(tipoMemoriaParam);
      if (socketProcesadorParam) setProcessorSocketProcesador(socketProcesadorParam);
      if (powerBackupParam) setPowerBackupKind(powerBackupParam);
      if (storageCapacityParam != null) setStorageCapacityGb(storageCapacityParam);
      if (searchParam) setSearchText(clampSearchQuery(searchParam));
      if (branchesParam.length) setSelectedBranches(branchesParam);
    }

    // ── 2. Sincronizar refs de comparación ─────────────────────────────────
    // Los refs se actualizan sincrónicamente aquí. Cuando React dispare el
    // siguiente ciclo de efectos (tras el setState de arriba), los efectos de
    // filtro y paginación verán que los valores NO cambiaron respecto a los
    // refs → no resetean la página ni hacen scrollIntoView.
    const restoredFilters = openedSingleProduct
      ? {
          marca: "",
          processorBrand: null,
          processorTipoMemoria: null,
          processorSocketProcesador: null,
          powerBackupKind: null,
          storageCapacityGb: null,
          searchText: "",
          orderBy: "",
          selectedBranches: [] as BranchStockFilterId[],
        }
      : {
          marca: marcaParam ? Number(marcaParam) : "",
          processorBrand: processorBrandParam ?? null,
          processorTipoMemoria: tipoMemoriaParam ?? null,
          processorSocketProcesador: socketProcesadorParam ?? null,
          powerBackupKind: powerBackupParam,
          storageCapacityGb: storageCapacityParam,
          searchText: clampSearchQuery(searchParam),
          orderBy: orderParam,
          selectedBranches: branchesParam,
        };
    prevFiltersRef.current = restoredFilters;
    prevPageRef.current = openedSingleProduct ? 1 : pageParam;

    // ── 3. Finalizar fase de restauración ──────────────────────────────────
    // Marcar como "ya no estamos restaurando" para que los efectos de
    // filtro/paginación actúen normalmente desde ahora en adelante.
    isRestoringRef.current = false;
    setUrlSyncReady(true);

    if (get("fresh") === "1" && !openedSingleProduct) {
      updateURL("/result-search-category", {
        idProduct: get("idProduct"),
        name: get("name"),
        categoryId: get("categoryId"),
        order: orderParam || undefined,
        page: pageParam > 1 ? pageParam : undefined,
      });
    }

    // Evitar que el browser interfiera con nuestra restauración manual de scroll.
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }

    // Strict Mode re-ejecuta efectos en el mismo commit con state aún vacío.
    // Si serialize corre antes del re-render, borra los filtros de la URL y el
    // 2.º restore ya no los encuentra. El cleanup bloquea hasta el siguiente restore.
    return () => {
      isRestoringRef.current = true;
      setUrlSyncReady(false);
    };
  }, []);

  const availableMarcas = useMemo(() => {
    if (!marcas?.length) return [];
    const brandList = (marcas as { idMarca?: number; name?: string }[]).map((item) => ({
      id: Number(item.idMarca),
      name: String(item.name ?? ""),
    }));
    const visibleIds = new Set(brandsInProducts(dataCopy, brandList).map((item) => item.id));
    return (marcas as any[])
      .filter((marcaItem) => visibleIds.has(Number(marcaItem.idMarca)))
      .sort((a, b) =>
        String(a?.name ?? "").localeCompare(String(b?.name ?? ""), "es", {
          sensitivity: "base",
        }),
      );
  }, [marcas, dataCopy]);

  const hasSidebar = single !== "1";

  const hasActiveFilters = Boolean(
    (marca && Number(marca) !== 0) ||
      selectedBranches.length > 0 ||
      processorBrand ||
      processorTipoMemoria ||
      processorSocketProcesador ||
      (showPowerBackupFilter && powerBackupKind) ||
      (showStorageCapacityFilter && storageCapacityGb != null) ||
      searchText.trim(),
  );

  const showAllSearchMatches = () => {
    const term = (name || "").trim();
    setMarca("");
    setSelectedBranches([]);
    setProcessorBrand(null);
    setProcessorTipoMemoria(null);
    setProcessorSocketProcesador(null);
    setPowerBackupKind(null);
    setStorageCapacityGb(null);
    setOrderBy("");
    setFilterValue("");
    setSearchText("");
    setPage(1);
    prevFiltersRef.current = {
      marca: "",
      processorBrand: null,
      processorTipoMemoria: null,
      processorSocketProcesador: null,
      powerBackupKind: null,
      storageCapacityGb: null,
      searchText: "",
      orderBy: "",
      selectedBranches: [],
    };
    const query = new URLSearchParams();
    if (term) query.set("name", term);
    else if (categoryId) query.set("categoryId", String(categoryId));
    onRouterLink(`/result-search-category?${query.toString()}`);
  };

  const handleResetFilters = () => {
    // Reset siempre aplica de inmediato (también en móvil/tablet).
    if (dataCategories) {
      let findCategory = dataCategories.find(
        (categori) => Number(categori.idCategorie) === Number(categoryId),
      );
      if (
        findCategory &&
        (isMotherboardCategoryName(findCategory.name) ||
          isProcessorCategoryName(findCategory.name))
      ) {
        setProcessorBrand(null);
        setProcessorSocketProcesador(null);
      }

      if (findCategory && isRamCategoryName(findCategory.name)) {
        setProcessorTipoMemoria(null);
      }

      if (findCategory && isCapacityFilterCategoryName(findCategory.name)) {
        setStorageCapacityGb(null);
      }
    }
    setMarca("");
    setSelectedBranches([]);
    setOrderBy("");
    setFilterValue("");
    setSearchText("");
    setPowerBackupKind(null);
    setStorageCapacityGb(null);
    // *** SOLUCIÓN 1: Reiniciar la página a 1 al resetear ***
    setPage(1);
    prevFiltersRef.current = {
      marca: "",
      processorBrand: null,
      processorTipoMemoria: null,
      processorSocketProcesador: null,
      powerBackupKind: null,
      storageCapacityGb: null,
      searchText: "",
      orderBy: "",
      selectedBranches: [],
    };

    if (isMobileFilters) {
      setFilterDraft(null);
      setSidebarOpen(false);
      pulseApplyingFilters();
    }
  };

  if (!isMounted) {
    return (
      <section className={styles.section}>
        <CatalogPageSkeleton variant="category" />
      </section>
    );
  }

  return (
    <section className={styles.section}>
      {!showPageLoading && hasSidebar && (
        <div className={styles.mobileBottomBar} data-list-sticky-filters>
          <button
            className={styles.mobileBottomBtn}
            onClick={() => setSortMenuOpen(true)}
          >
            <MdArrowDropDown size={24} className={styles.mobileSortIcon} />
            <span className={styles.mobileSortLabel}>Ordenar</span>
          </button>
          <div className={styles.mobileBottomDivider} />
          <button
            type="button"
            className={`${styles.mobileBottomBtn}${hasActiveFilters ? ` ${styles.mobileBottomBtnHasFilters}` : ""}`}
            onClick={openFilterSidebar}
            aria-label={
              hasActiveFilters ? "Filtrar (filtros activos)" : "Filtrar"
            }
          >
            <MdFilterList size={24} />
            <span>Filtrar</span>
            {hasActiveFilters ? (
              <span className={styles.filterActiveDot} aria-hidden />
            ) : null}
          </button>
        </div>
      )}

      {(() => {
        let findNameCategory = dataCategories.find(
          (categorie) => Number(categorie?.idCategorie) === Number(categoryId),
        );

        if (findNameCategory) {
          let findImg = banners_x_categoria.find((banner: any) =>
            bannerMatchesCategoryName(banner, findNameCategory?.name),
          );
          if (findImg) {
            return (
              <div className="w-full flex justify-center">
                {/* <div
                  className="
                 relative
                        overflow-hidden
                        rounded-3xl
                        bg-g         
                        radient-to-br
                      from-zinc-100
                      to-zinc-200
                      dark:from-zinc-900
                      dark:to-zinc-800
                        shadow-2xl
                        border
                      border-white/20
                      p-6
                      backdrop-blur-sm
                      transition-all
                      duration-500
                      hover:scale-[1.01]
                      hover:shadow-[0_20px_60px_rgba(0,0,0,0.25)]
    "
                > */}
                {/* Glow decorativo */}
                {/* <div className="absolute inset-0 bg-white dark:bg-zinc-900/5 pointer-events-none" /> */}

                <ImageWithFallback
                  src={findImg?.pathImg}
                  width={1920}
                  height={470}
                  alt={`Img de categoria ${findNameCategory?.name}`}
                  className={`
                   rounded
                  transition-transform
                  duration-500
                  hover:scale-105
                  ${styles.imgPortada}
              `}
                  priority
                />
                {/* </div> */}
              </div>
            );
          }
        }
      })()}
      {!showPageLoading ? (
        <div className={`mt-2 w-full ${hasSidebar ? styles.mainGrid : ""}`}>
          {hasSidebar && (
            <>
              {sortMenuOpen ? (
                <BodyPortal>
                  <div
                    className={styles.mobileSortOverlay}
                    onClick={() => setSortMenuOpen(false)}
                  />
                  <div className={styles.mobileSortMenu} role="dialog" aria-label="Ordenar por">
                    <div className={styles.mobileSortMenuHeader}>
                      <span className={styles.mobileSortMenuTitle}>Ordenar por</span>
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
                            className={`${styles.mobileSortMenuOption} ${orderBy === opt.value ? styles.mobileSortMenuOptionActive : ""}`}
                            onClick={() => {
                              setFilterValue(opt.value);
                              setOrderBy(opt.value);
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

              <MaybeBodyPortal enabled={isMobileFilters}>
              {sidebarOpen ? (
                  <div
                    className={`${styles.sidebarOverlay} ${styles.overlayOpen}`}
                    onClick={closeFilterSidebar}
                  />
              ) : null}

              <aside
                ref={sidebarRef}
                className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}
              >

                <div className={styles.sidebarMobileOnlyContent}>
                  <div className={styles.sidebarMobileHeader}>
                    <h4 className={styles.sidebarMobileTitle}>Filtros</h4>
                    <button
                      type="button"
                      className={styles.sidebarMobileCloseBtn}
                      onClick={closeFilterSidebar}
                      aria-label="Cerrar filtros"
                    >
                      <X size={18} strokeWidth={2.25} />
                    </button>
                  </div>

                  <div style={{ position: 'relative', width: '100%', marginBottom: '12px' }}>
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
                        width: '100%',
                        height: '42px',
                        padding: '0 40px 0 38px',
                        borderRadius: '21px',
                        border: '1px solid var(--app-border)',
                        backgroundColor: 'var(--app-input-bg)',
                        fontSize: '14px',
                        outline: 'none',
                        color: 'var(--app-text)',
                        transition: 'all 0.2s',
                        boxSizing: 'border-box'
                      }}
                      onFocus={(e) => {
                        e.currentTarget.style.borderColor = 'var(--app-brand)';
                        e.currentTarget.style.backgroundColor = 'var(--app-surface)';
                        e.currentTarget.style.boxShadow = '0 0 0 3px var(--app-brand-soft)';
                      }}
                      onBlur={(e) => {
                        e.currentTarget.style.borderColor = 'var(--app-border)';
                        e.currentTarget.style.backgroundColor = 'var(--app-input-bg)';
                        e.currentTarget.style.boxShadow = 'none';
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
                      style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                    >
                      <circle cx="11" cy="11" r="8"></circle>
                      <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                  </div>

                  <div className={styles.viewModeSidebarRow}>
                    <span className={styles.viewModeSidebarLabel}>Vista</span>
                    <div className={styles.viewModeToggle}>
                      <button
                        type="button"
                        className={`${styles.toggleBtn} ${viewMode === "square" ? styles.toggleBtnActive : ""}`}
                        onClick={() => {
                          setViewMode("square");
                          localStorage.setItem("viewMode", "square");
                        }}
                        aria-label="Vista cuadrícula"
                      >
                        <LayoutGrid size={15} strokeWidth={2.25} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.toggleBtn} ${viewMode === "rectangular" ? styles.toggleBtnActive : ""}`}
                        onClick={() => {
                          setViewMode("rectangular");
                          localStorage.setItem("viewMode", "rectangular");
                        }}
                        aria-label="Vista lista"
                      >
                        <Rows size={15} strokeWidth={2.25} />
                      </button>
                    </div>
                  </div>
                  <hr style={{ margin: '14px 0' }} />
                </div>
                <button
                  className={styles.resetFilterBtn}
                  onClick={handleResetFilters}
                >
                  Resetear Filtro
                  <MdFilterList size={22} />
                </button>

                <span className={styles.sidebarTitle}>Bodegas</span>
                <ul className={`${styles.marcaList} ${styles.branchFilterList}`}>
                  {BRANCH_STOCK_FILTER_OPTIONS.map((branch) => {
                    const count = countProductsWithBranchStock(dataCopy, branch);
                    const checked = uiSelectedBranches.includes(branch.id);
                    const optionId = `branch-stock-${branch.id}`;

                    return (
                      <li key={branch.id}>
                        <label
                          htmlFor={optionId}
                          className={`${styles.marcaLabel}${count === 0 ? ` ${styles.marcaLabelDisabled}` : ""}`}
                          onClick={(e) => {
                            e.preventDefault();
                            if (count === 0 && !checked) return;
                            toggleBranchFilter(branch.id);
                          }}
                        >
                          <input
                            type="checkbox"
                            id={optionId}
                            name="branch-stock"
                            value={branch.id}
                            checked={checked}
                            onChange={() => {}}
                            disabled={count === 0 && !checked}
                            style={{ pointerEvents: "none" }}
                          />
                          <span className={styles.marcaName}>{branch.label}</span>
                          <span className={styles.marcaCount}>
                            {`(${count.toLocaleString()})`}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                {availableMarcas.length > 0 &&
                  availableMarcas[0]?.idMarca != null && (
                  <>
                <span className={`${styles.sidebarTitle} ${styles.sidebarTitleSpaced}`}>
                  Marcas
                </span>
                <ul className={styles.marcaList}>
                  {marcas &&
                    availableMarcas
                      .filter((m: any) => m && m.idMarca != null && !isNaN(m.idMarca))
                      .map((m: any, indexMarca: number) => (
                        <li key={indexMarca}>
                          <label
                            htmlFor={`marca${m.idMarca}`}
                            className={styles.marcaLabel}
                            onClick={(e) => {
                              e.preventDefault();
                              setUiMarca(Number(uiMarca) === m.idMarca ? 0 : m.idMarca);
                            }}
                          >
                            <input
                              type="radio"
                              id={`marca${m.idMarca}`}
                              name="marca"
                              value={m.idMarca ?? ""}
                              checked={Number(uiMarca) === m.idMarca}
                              onChange={() => { }}
                              style={{ pointerEvents: "none" }}
                            />
                            <span className={styles.marcaName}>{m.name}</span>
                            <span className={styles.marcaCount}>
                              {`(${Number(
                                dataCopy.filter((item: any) =>
                                  productMatchesBrand(
                                    item,
                                    {
                                      id: Number(m.idMarca),
                                      name: String(m.name ?? ""),
                                    },
                                    (marcas as { idMarca?: number; name?: string }[]).map(
                                      (brand) => ({
                                        id: Number(brand.idMarca),
                                        name: String(brand.name ?? ""),
                                      }),
                                    ),
                                  ),
                                ).length,
                              ).toLocaleString()})`}
                            </span>
                          </label>
                        </li>
                      ))}
                </ul>
                  </>
                )}
                {showPowerBackupFilter &&
                  powerBackupCounts.regulador + powerBackupCounts.nobreak > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <span className={styles.sidebarTitle}>Tipo de equipo</span>
                      <ul className={styles.marcaList}>
                        {POWER_BACKUP_FILTER_OPTIONS.map((option) => {
                          const count = powerBackupCounts[option.id];
                          const optionId = `tipo-equipo-${option.id}`;

                          return (
                            <li key={option.id}>
                              <label
                                htmlFor={optionId}
                                className={`${styles.marcaLabel}${count === 0 ? ` ${styles.marcaLabelDisabled}` : ""}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (count === 0) return;
                                  setUiPowerBackupKind(
                                    uiPowerBackupKind === option.id ? null : option.id,
                                  );
                                }}
                              >
                                <input
                                  type="radio"
                                  id={optionId}
                                  name="tipo-equipo"
                                  checked={uiPowerBackupKind === option.id}
                                  disabled={count === 0}
                                  value={option.id}
                                  onChange={() => {}}
                                  style={{ pointerEvents: "none" }}
                                />
                                <span className={styles.marcaName}>{option.label}</span>
                                <span className={styles.marcaCount}>
                                  {`(${Number(count).toLocaleString()})`}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                {showStorageCapacityFilter &&
                  availableStorageCapacities.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <span className={styles.sidebarTitle}>Capacidad</span>
                      <ul className={styles.marcaList}>
                        {availableStorageCapacities.map((capacity) => {
                          const count = countProductsByStorageCapacity(
                            dataCopy,
                            capacity.gb,
                          );
                          const optionId = `capacidad-gb-${capacity.gb}`;

                          return (
                            <li key={capacity.gb}>
                              <label
                                htmlFor={optionId}
                                className={`${styles.marcaLabel}${count === 0 ? ` ${styles.marcaLabelDisabled}` : ""}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (count === 0) return;
                                  setUiStorageCapacityGb(
                                    uiStorageCapacityGb === capacity.gb
                                      ? null
                                      : capacity.gb,
                                  );
                                }}
                              >
                                <input
                                  type="radio"
                                  id={optionId}
                                  name="capacidad-gb"
                                  checked={uiStorageCapacityGb === capacity.gb}
                                  disabled={count === 0}
                                  value={capacity.gb}
                                  onChange={() => {}}
                                  style={{ pointerEvents: "none" }}
                                />
                                <span className={styles.marcaName}>
                                  {capacity.label}
                                </span>
                                <span className={styles.marcaCount}>
                                  {`(${Number(count).toLocaleString()})`}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                {isRamCategoryName(
                  dataCategories.find(
                    (categorie) =>
                      Number(categorie?.idCategorie) === Number(categoryId),
                  )?.name,
                ) &&
                  availableMemoryTypes.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <span className={styles?.sidebarTitle}>
                        {MEMORY_TYPE_PROP.toUpperCase()}
                      </span>
                      <ul className={styles.marcaList}>
                        {availableMemoryTypes.map((tipoMemoria) => {
                          const lengthBrand = countProductsByMemoryType(
                            dataCopy,
                            tipoMemoria,
                          );
                          const optionId = `tipo-memoria-${tipoMemoria
                            .toLowerCase()
                            .replace(/\s+/g, "-")}`;

                          return (
                            <li key={tipoMemoria}>
                              <label
                                htmlFor={optionId}
                                className={`${styles.marcaLabel}${lengthBrand === 0 ? ` ${styles.marcaLabelDisabled}` : ""}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (lengthBrand === 0) return;
                                  setUiProcessorTipoMemoria(
                                    uiProcessorTipoMemoria === tipoMemoria
                                      ? null
                                      : tipoMemoria,
                                  );
                                }}
                              >
                                <input
                                  type="radio"
                                  id={optionId}
                                  name="tipo-memoria"
                                  checked={uiProcessorTipoMemoria === tipoMemoria}
                                  disabled={lengthBrand === 0}
                                  value={tipoMemoria}
                                  onChange={handleOnSelectTipoMemoria}
                                  style={{ pointerEvents: "none" }}
                                />
                                <span className={styles.marcaName}>{tipoMemoria}</span>
                                <span className={styles.marcaCount}>
                                  {`(${Number(lengthBrand).toLocaleString()})`}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                {(isMotherboardCategoryName(
                  dataCategories.find(
                    (categorie) =>
                      Number(categorie?.idCategorie) === Number(categoryId),
                  )?.name,
                ) ||
                  isProcessorCategoryName(
                    dataCategories.find(
                      (categorie) =>
                        Number(categorie?.idCategorie) === Number(categoryId),
                    )?.name,
                  )) &&
                  availableProcessorBrands.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <span className={styles.sidebarTitle}>
                        Marca del procesador
                      </span>
                      <ul className={styles.marcaList}>
                        {availableProcessorBrands.map((brand) => {
                          const lengthBrand = countProductsByProcessorBrand(
                            dataCopy,
                            brand,
                          );

                          return (
                            <li key={brand}>
                              <label
                                htmlFor={`marca-procesador-madre-${brand.toLowerCase()}`}
                                className={`${styles.marcaLabel}${lengthBrand === 0 ? ` ${styles.marcaLabelDisabled}` : ""}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (lengthBrand === 0) return;
                                  setUiProcessorBrand(
                                    uiProcessorBrand === brand ? null : brand,
                                  );
                                }}
                              >
                                <input
                                  type="radio"
                                  id={`marca-procesador-madre-${brand.toLowerCase()}`}
                                  name="marca-procesador"
                                  checked={uiProcessorBrand === brand}
                                  disabled={lengthBrand === 0}
                                  value={brand === "INTEL" ? 1 : 2}
                                  onChange={() => { }}
                                  style={{ pointerEvents: "none" }}
                                />
                                <span className={styles.marcaName}>{brand}</span>
                                <span className={styles.marcaCount}>
                                  {`(${Number(lengthBrand).toLocaleString()})`}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                {(isMotherboardCategoryName(
                  dataCategories.find(
                    (categorie) =>
                      Number(categorie?.idCategorie) === Number(categoryId),
                  )?.name,
                ) ||
                  isProcessorCategoryName(
                    dataCategories.find(
                      (categorie) =>
                        Number(categorie?.idCategorie) === Number(categoryId),
                    )?.name,
                  )) &&
                  availableProcessorSockets.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <span className={styles.sidebarTitle}>
                        Socket del procesador
                      </span>
                      <ul className={styles.marcaList}>
                        {availableProcessorSockets.map((socketProcesador) => {
                          const lengthSocketProcesador =
                            countProductsByProcessorSocket(
                              dataCopy,
                              socketProcesador,
                            );
                          const socketOptionId = `socket-procesador-${socketProcesador
                            .toLowerCase()
                            .replace(/\s+/g, "-")}`;

                          return (
                            <li key={socketProcesador}>
                              <label
                                htmlFor={socketOptionId}
                                className={`${styles.marcaLabel}${lengthSocketProcesador === 0 ? ` ${styles.marcaLabelDisabled}` : ""}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (lengthSocketProcesador === 0) return;
                                  setUiProcessorSocketProcesador(
                                    uiProcessorSocketProcesador === socketProcesador
                                      ? null
                                      : socketProcesador,
                                  );
                                }}
                              >
                                <input
                                  type="radio"
                                  id={socketOptionId}
                                  name="socket-procesador"
                                  checked={
                                    uiProcessorSocketProcesador === socketProcesador
                                  }
                                  disabled={lengthSocketProcesador === 0}
                                  value={socketProcesador}
                                  onChange={() => { }}
                                  style={{ pointerEvents: "none" }}
                                />
                                <span className={styles.marcaName}>
                                  {socketProcesador}
                                </span>
                                <span className={styles.marcaCount}>
                                  {`(${Number(lengthSocketProcesador).toLocaleString()})`}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                <div className={styles.sidebarMobileFooter}>
                  <button
                    type="button"
                    className={styles.applyFiltersBtn}
                    onClick={applyFilterSidebar}
                    disabled={applyingFilters}
                  >
                    {applyingFilters ? "Aplicando..." : "Aplicar filtros"}
                  </button>
                </div>
              </aside>
              </MaybeBodyPortal>
            </>
          )}

          <div className={styles.mainContent}>
            <h3
              id="list-results-header"
              className={styles.categoryTitle}
              ref={titleRef}
            >
              {visibleProducts.length > 0 ? (visibleProducts[0] as any).nameCategoria : ""}
            </h3>
            {showDirectCategoryResultsLabel &&
            visibleProducts.length > 0 &&
            categoryDisplayName ? (
              <p className={styles.categoryProductCount}>
                {formatCategoryResultsLabel(
                  visibleProducts.length,
                  categoryDisplayName,
                )}
              </p>
            ) : null}

            {single === "1" && !showPageLoading && (
              <div className={styles.singlePickNote}>
                <p className={styles.singlePickText}>
                  Este es el producto que elegiste en la búsqueda.
                </p>
                {name?.trim() || categoryId ? (
                  <button
                    type="button"
                    className={styles.singlePickAll}
                    onClick={showAllSearchMatches}
                  >
                    {name?.trim()
                      ? `Ver todos los resultados de “${name.trim()}”`
                      : "Ver todos los productos de la categoría"}
                  </button>
                ) : null}
              </div>
            )}

            {dataCopy && dataCopy.length > 0 && single !== "1" && (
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
                    onChange={(event) =>
                      setUiSearchText(event.currentTarget.value)
                    }
                    value={searchText}
                  />
                  </FilterSearchField>
                  <div className={styles.searchActions}>
                    <div className={styles.viewModeToggle}>
                      <button
                        type="button"
                        className={`${styles.toggleBtn} ${viewMode === "square" ? styles.toggleBtnActive : ""}`}
                        onClick={() => {
                          setViewMode("square");
                          localStorage.setItem("viewMode", "square");
                        }}
                        aria-label="Vista cuadrícula"
                      >
                        <LayoutGrid size={15} strokeWidth={2.25} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.toggleBtn} ${viewMode === "rectangular" ? styles.toggleBtnActive : ""}`}
                        onClick={() => {
                          setViewMode("rectangular");
                          localStorage.setItem("viewMode", "rectangular");
                        }}
                        aria-label="Vista lista"
                      >
                        <Rows size={15} strokeWidth={2.25} />
                      </button>
                    </div>

                    <div className={styles.sortWrapper}>
                      <span className={styles.sortLabel}>Ordenar por:</span>
                      <select
                        className={`form-select ${styles.sortSelect}`}
                        value={filterValue}
                        onChange={(event) => {
                          setFilterValue(event.target?.value);
                          setOrderBy(event.target?.value);
                        }}
                      >
                        <option value={""} disabled>
                          Selecciona una opción
                        </option>
                        <option value={"1"}>Mayor precio</option>
                        <option value={"2"}>Menor precio</option>
                      </select>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div
              className="w-full mt-2 flex justify-end"
              style={{ padding: "2px" }}
            >
              {single !== "1" && visibleProducts && visibleProducts?.length > 0 && (
                <div className={styles.paginationWrapper}>
                  <PaginationComponent
                    onChange={handleChangePage}
                    page={page}
                    count={Math.ceil(visibleProducts.length / itemsPerPage)}
                  />
                </div>
              )}
            </div>

            <hr />

            <div>
              {visibleProducts.length > 0 ? (
                viewMode === "square" ? (
                  <div className={styles.productsGrid}>
                    {paginatedProducts.map((item) => (
                      <div key={item.idProduct} className={styles.productSquareCard}>
                        <div className={styles.squareMedia}>
                          <div className={styles.squareCardHeader}>
                            <ProductActionButtonsRow>
                              <FavoriteActionButton
                                size="sm"
                                isFavorite={Boolean((item as any)?.isFavorite)}
                                loading={Boolean(
                                  loadingToogleFavorite[Number(item?.idProduct)],
                                )}
                                onClick={async () => {
                                  const isFavorite = (item as any)?.isFavorite;
                                  setLoadingToogleFavorite((prev) => ({
                                    ...prev,
                                    [item?.idProduct]: true,
                                  }));
                                  try {
                                    await handleToggleFavorites(
                                      isFavorite,
                                      Number(item?.idProduct),
                                      setDataCopy,
                                      setDataCopy,
                                    );
                                  } finally {
                                    setLoadingToogleFavorite((prev) => ({
                                      ...prev,
                                      [item?.idProduct]: false,
                                    }));
                                  }
                                }}
                              />
                              <ShareActionButton
                                size="sm"
                                onClick={() =>
                                  handleShare(getShareProductUrl(item?.idProduct))
                                }
                              />
                            </ProductActionButtonsRow>
                          </div>

                          <div className={styles.squareCarouselWrapper}>
                            <ProductImageCarousel
                              images={(item as any).image_url}
                              imageClassName={styles.squareProductImg}
                              slideClassName={styles.squareCarouselSlide}
                              imageSizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 20vw"
                              imageTransform="tr=w-400,q-70,f-auto"
                              onNavigate={() =>
                                onRouterLink(`/detailsProduct/${item.idProduct}`)
                              }
                            />
                          </div>
                        </div>

                        <div className={styles.squareCardBody}>
                          <a
                            role="button"
                            onClick={() =>
                              onRouterLink(`/detailsProduct/${item.idProduct}`)
                            }
                            className={styles.squareProductName}
                            title={item.name}
                          >
                            {item.name}
                          </a>

                          <div className={styles.squareSkuRating}>
                            <span className={styles.squareSku}>SKU: {item.sku}</span>
                            {(() => {
                              const reviews = Array.isArray(item.reviews)
                                ? item.reviews
                                : [];
                              const promedioRating =
                                reviews.length > 0
                                  ? reviews.reduce(
                                      (sum: number, review: any) =>
                                        sum + Number(review.rating || 0),
                                      0,
                                    ) / reviews.length
                                  : 0;
                              return (
                                <div className={styles.squareRatingRow}>
                                  <ProductRatingSummary
                                    averageRating={promedioRating}
                                    reviews={reviews}
                                    productId={item.idProduct}
                                    compact
                                  />
                                </div>
                              );
                            })()}
                          </div>

                          <div className={styles.squarePriceStockRow}>
                            <span className={styles.squarePrice}>
                              {formatCurrency(Number(item.price))}
                            </span>
                            <div className={styles.squareStockRow}>
                              <span
                                className={`${styles.stockDot} ${item?.stock === undefined
                                  ? styles.stockDotOut
                                  : item.stock > 10
                                    ? styles.stockDotHigh
                                    : item.stock > 0
                                      ? styles.stockDotLow
                                      : styles.stockDotOut
                                  }`}
                              />
                              <BranchStockTooltip product={item}>
                                <span className={styles.squareStockText}>
                                  {item.stock === 0
                                    ? "Sin stock"
                                    : item.stock < 10
                                      ? `¡Solo ${item?.stock} pzas!`
                                      : `${item?.stock} pzas.`}
                                </span>
                              </BranchStockTooltip>
                            </div>
                          </div>

                          <div className={styles.squareActions}>
                            <button
                              disabled={
                                loadingAddProductCar[item.idProduct] ||
                                item.stock == 0
                              }
                              className={styles.squareAddToCartBtn}
                              onClick={() => {
                                if (needsBranchSelector(item)) {
                                  openBranchSelectorModal(
                                    setDataModal,
                                    hasToken,
                                    item,
                                  );
                                  return;
                                }
                                handleAddProductCart(item);
                              }}
                            >
                              {item?.isPC == 0 &&
                                loadingAddProductCar[item.idProduct] &&
                                Number(item?.providerId) != 1 ? (
                                <MdAutorenew
                                  size={16}
                                  className="m-auto the-spinner"
                                />
                              ) : item.stock == 0 ? (
                                "No disponible"
                              ) : (
                                <>
                                  Agregar
                                  <MdShoppingCart size={14} color="currentColor" />
                                </>
                              )}
                            </button>

                            <button
                              className={styles.squareBuyNowBtn}
                              disabled={item?.stock === 0}
                              onClick={() => handleComprarAhora(item)}
                            >
                              {item?.stock !== 0 ? "Comprar Ahora" : "No disponible"}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={styles.productsList}>
                    {paginatedProducts.map((item) => (
                      <div key={item.idProduct} className={styles.productCard}>
                        <ProductActionButtonsRow className={styles.productCardActions}>
                          <FavoriteActionButton
                            isFavorite={Boolean((item as any)?.isFavorite)}
                            loading={Boolean(
                              loadingToogleFavorite[Number(item?.idProduct)],
                            )}
                            onClick={async () => {
                              const isFavorite = (item as any)?.isFavorite;
                              setLoadingToogleFavorite((prev) => ({
                                ...prev,
                                [item?.idProduct]: true,
                              }));
                              try {
                                await handleToggleFavorites(
                                  isFavorite,
                                  Number(item?.idProduct),
                                  setDataCopy,
                                  setDataCopy,
                                );
                              } finally {
                                setLoadingToogleFavorite((prev) => ({
                                  ...prev,
                                  [item?.idProduct]: false,
                                }));
                              }
                            }}
                          />
                          <ShareActionButton
                            onClick={() =>
                              handleShare(getShareProductUrl(item?.idProduct))
                            }
                          />
                        </ProductActionButtonsRow>

                        <div className={styles.productRow}>
                          <div className={styles.productInfo}>
                            <div className={styles.itemComponent}>
                              <a
                                role="button"
                                onClick={() =>
                                  onRouterLink(
                                    `/detailsProduct/${item.idProduct}`,
                                  )
                                }
                                className={styles.productName}
                              >
                                {item.name}
                              </a>

                              <div className={styles.skuRatingGrid}>
                                <div className={styles.skuMeta}>
                                  <span className={styles.skuText}>
                                    SKU: {item.sku}
                                  </span>
                                  {item?.upc ? (
                                    <span className={styles.upcText}>
                                      UPC:
                                      <span className={styles.upcValue}>
                                        {item.upc}
                                      </span>
                                    </span>
                                  ) : null}
                                </div>

                                {(() => {
                                  const reviews = Array.isArray(item.reviews)
                                    ? item.reviews
                                    : [];
                                  const promedioRating =
                                    reviews.length > 0
                                      ? reviews.reduce(
                                          (sum: number, review: any) =>
                                            sum + Number(review.rating || 0),
                                          0,
                                        ) / reviews.length
                                      : 0;
                                  return (
                                    <ProductRatingSummary
                                      averageRating={promedioRating}
                                      reviews={reviews}
                                      productId={item.idProduct}
                                    />
                                  );
                                })()}
                              </div>

                              <div className={styles.detailGrid}>
                                <div>
                                  {item?.caracteristicas &&
                                    (typeof item?.caracteristicas === "object" ||
                                      typeof item?.caracteristicas === "string") ? (
                                    (() => {
                                      try {
                                        const caracs =
                                          parseProductCaracteristicas(item.caracteristicas);
                                        if (
                                          Array.isArray(caracs) &&
                                          caracs.length > 0
                                        ) {
                                          return (
                                            <ul
                                              style={{
                                                listStyle: "none",
                                                padding: 0,
                                                margin: 0,
                                              }}
                                            >
                                              {caracs
                                                .slice(0, 6)
                                                .map(
                                                  (carac: any, index: number) => (
                                                    <li
                                                      key={index}
                                                      style={{
                                                        fontSize: 13,
                                                        marginTop: 4,
                                                      }}
                                                    >
                                                      <span
                                                        style={{
                                                          fontWeight: "bold",
                                                        }}
                                                      >
                                                        {carac.prop}:{" "}
                                                      </span>
                                                      <span
                                                        style={{
                                                          fontStyle: "italic",
                                                          wordBreak: "break-word",
                                                        }}
                                                      >
                                                        {carac.value &&
                                                          carac.value.length > 70
                                                          ? `${carac.value.slice(0, 70)}...`
                                                          : carac.value || "—"}
                                                      </span>
                                                    </li>
                                                  ),
                                                )}
                                            </ul>
                                          );
                                        }
                                        return (
                                          <span className={styles.featuresText}>
                                            Sin características disponibles
                                          </span>
                                        );
                                      } catch (e) {
                                        return (
                                          <span className={styles.featuresText}>
                                            Sin características disponibles
                                          </span>
                                        );
                                      }
                                    })()
                                  ) : (
                                    <span className={styles.featuresText}>
                                      Sin características disponibles
                                    </span>
                                  )}
                                </div>

                                <div className={styles.priceBlock}>
                                  <span className={styles.priceValue}>
                                    {formatCurrency(Number(item.price))}
                                  </span>
                                  <div className={styles.stockRow}>
                                    <span
                                      className={`${styles.stockDot} ${item?.stock === undefined
                                        ? styles.stockDotOut
                                        : item.stock > 10
                                          ? styles.stockDotHigh
                                          : item.stock > 0
                                            ? styles.stockDotLow
                                            : styles.stockDotOut
                                        }`}
                                    />

                                    <BranchStockTooltip product={item}>
                                      <span className={styles.stockText}>
                                        {item.stock === 0
                                          ? "Sin stock"
                                          : item.stock < 10
                                            ? `¡Solo quedan ${item?.stock} pzas!`
                                            : `Disponibles: ${item?.stock} pzas.`}
                                      </span>
                                    </BranchStockTooltip>
                                  </div>
                                </div>

                                <div className={styles.addToCartWrapper}>
                                  <button
                                    disabled={
                                      loadingAddProductCar[item.idProduct] ||
                                      item.stock == 0
                                    }
                                    className={styles.addToCartBtn}
                                    onClick={() => {
                                      if (needsBranchSelector(item)) {
                                        openBranchSelectorModal(
                                          setDataModal,
                                          hasToken,
                                          item,
                                        );
                                        return;
                                      }
                                      handleAddProductCart(item);
                                    }}
                                  >
                                    {item?.isPC == 0 &&
                                      loadingAddProductCar[item.idProduct] &&
                                      Number(item?.providerId) != 1 ? (
                                      <MdAutorenew
                                        size={20}
                                        className="m-auto the-spinner"
                                      />
                                    ) : item.stock == 0 ? (
                                      "No disponible"
                                    ) : (
                                      <>
                                        Agregar al carrito
                                        <MdShoppingCart size={20} color="currentColor" />
                                      </>
                                    )}
                                  </button>

                                  <button
                                    className={styles.buyNowBtn}
                                    disabled={item?.stock === 0}
                                    onClick={() => handleComprarAhora(item)}
                                  >
                                    {item?.stock !== 0
                                      ? "Comprar Ahora"
                                      : "No disponible"}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className={styles.carouselWrapper}>
                            <ProductImageCarousel
                              images={(item as any).image_url}
                              imageClassName={styles.listProductImg}
                              slideClassName={styles.carouselSlide}
                              imageSizes="(max-width: 768px) 80vw, (max-width: 1200px) 40vw, 200px"
                              imageTransform="tr=w-600,q-70,f-auto"
                              onNavigate={() =>
                                onRouterLink(`/detailsProduct/${item.idProduct}`)
                              }
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <EmptyState
                  title={
                    single === "1"
                      ? "Producto no disponible"
                      : "Sin contenido disponible"
                  }
                  description={
                    single === "1"
                      ? "El producto que elegiste ya no tiene existencia o no está activo."
                      : "No hay productos que coincidan con tu búsqueda o filtros."
                  }
                  icon="search"
                />
              )}
            </div>
          </div>
        </div>
      ) : (
        <CatalogPageSkeleton variant="category" />
      )}

      {!showPageLoading && single !== "1" && visibleProducts.length > 0 && (
        <div className={styles.paginationWrapper}>
          <PaginationComponent
            onChange={handleChangePage}
            page={page}
            count={Math.ceil(visibleProducts.length / itemsPerPage)}
          />
        </div>
      )}
    </section>
  );
};

export default SearchCategoryContent;
