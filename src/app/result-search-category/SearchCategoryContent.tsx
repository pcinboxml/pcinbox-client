"use client";

import styles from "./result-search-category.module.css";
import ImageWithFallback from "@/app/components/imageWithFallback/ImageWithFallback";
import { Alert, Box, Rating, styled, Tooltip } from "@mui/material";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import useProveedores from "../services/proveedores/useProveedores";
import useService from "../services/useService";
import ProductImageCarousel from "../components/productImageCarousel/ProductImageCarousel";
import {
  MdArrowDropDown,
  MdAutorenew,
  MdShoppingCart,
  MdStar,
  MdFilterList,
} from "react-icons/md";

import useResultSearchCategory from "./useResultSearchCategory";
import { useSearchParams, usePathname } from "next/navigation";
import PaginationComponent from "../components/pagination/PaginationComponent";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import BranchSelector from "../components/branchSelector/BranchSelector";
import BranchStockTooltip from "../components/branchStockTooltip/BranchStockTooltip";
import { useSafeSearchParams } from "../hooks/useSafeSearchParams";
import { Heart, Share2, LayoutGrid, Rows } from "lucide-react";
import { getShareProductUrl } from "../lib/getSiteUrl";
import { normalizeSearchTerm } from "@/app/utils/searchNormalization";
import { subscribeCatalogLiveSync } from "../utils/catalogLiveSyncBus";
import { applyCatalogLiveUpdates } from "../utils/catalogLiveSync.utils";

const SearchCategoryContent = () => {
  // Al principio del componente
  //useScrollPosition("scroll-/result-search-category");

  const {
    setDataModal,
    socketPagos,
    socketServer,
    setDataFavorites,
    dataCategories,
  } = useTheContext();

  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [loadingToogleFavorite, setLoadingToogleFavorite] = useState<
    Record<number, boolean>
  >({});
  const [filterValue, setFilterValue] = useState<any>("");
  const [viewMode, setViewMode] = useState<"rectangular" | "square">("square");
  const [isMounted, setIsMounted] = useState<boolean>(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedMode = localStorage.getItem("viewMode");
      if (savedMode === "rectangular" || savedMode === "square") {
        setViewMode(savedMode);
      }
    }
    setIsMounted(true);
  }, []);
  const { requestPostProveedor } = useProveedores();
  const [dataCopy, setDataCopy] = useState<ProductI[]>([]);
  const [marcas, setMarcas] = useState([]);
  const [marca, setMarca] = useState<any>("");
  const [processorBrand, setProcessorBrand] = useState<"INTEL" | "AMD" | null>(
    null,
  );
  const [processorTipoMemoria, setProcessorTipoMemoria] = useState<
    "DDR4" | "DDR5" | null
  >(null);

  const [processorSocketProcesador, setProcessorSocketProcesador] = useState<
    "AM4" | "AM5" | null
  >(null);

  const [searchText, setSearchText] = useState<string>("");
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [sortMenuOpen, setSortMenuOpen] = useState<boolean>(false);
  const [orderBy, setOrderBy] = useState<any>("");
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
    setBannerXCategoria,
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
    searchText,
    orderBy,
  });

  /**
   * isRestoringRef — true durante el primer ciclo de efectos tras el montaje.
   * Evita que el efecto "filtros cambiaron → page=1" y el efecto
   * "page cambió → scrollIntoView" se activen cuando el init effect restaura
   * el estado desde los searchParams de la URL (navegación atrás/adelante).
   * Se pone en false al final del init effect, por lo que cualquier cambio
   * posterior es considerado acción del usuario y sí dispara esos efectos.
   */
  const isRestoringRef = useRef(true);

  useEffect(() => {
    if (idProduct || name || categoryId) {
      handleGetData();
    }
  }, [idProduct, name, categoryId]);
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
    try {
      setLoadingData(true);
      const resp = await requestPostProveedor(
        { idProduct: idProduct, name: name ? normalizeSearchTerm(name) : undefined, categoryId },
        "/getProductByCategoryIdAndIdProduct",
      );
      setLoadingData(false);
      if (resp.status == 200) {
        const payload = resp.data;
        let products = (payload.data.data ?? []).filter(
          (product: any) => Number(product?.stock) > 0,
        );

        if (single === "1" && idProduct) {
          products = products.filter(
            (product: any) =>
              String(product.idProduct) === String(idProduct),
          );
        }

        setDataCopy(products);
        setMarcas(payload.data.marcas ?? []);
      }
    } catch (error) {
      setLoadingData(false);
    }
  };

  const handleOnSelectMarca = (event: ChangeEvent<HTMLInputElement>) => {
    setMarca(Number(event.target.value));
    import("../utils/scrollUtils").then(mod => mod.scrollToTopRobust(0));
  };

  const handleOnSelectMarcaProcesadorMadre = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const type = event.target.value === "1" ? "INTEL" : "AMD";
    setProcessorBrand(type);
    import("../utils/scrollUtils").then(mod => mod.scrollToTopRobust(0));
  };

  const handleOnSelectTipoMemoria = (event: ChangeEvent<HTMLInputElement>) => {
    const type = event?.target?.value === "1" ? "DDR4" : "DDR5";
    setProcessorTipoMemoria(type);
    import("../utils/scrollUtils").then(mod => mod.scrollToTopRobust(0));
  };

  const handleOnSelectSocketProcesador = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const type = event?.target?.value === "1" ? "AM4" : "AM5";
    setProcessorSocketProcesador(type);
    import("../utils/scrollUtils").then(mod => mod.scrollToTopRobust(0));
  };

  const visibleProducts = useMemo(() => {
    let filtered = [...dataCopy];

    if (marca) {
      filtered = filtered.filter((item: any) => item.marcaId == marca);
    }

    if (processorBrand || processorTipoMemoria || processorSocketProcesador) {
      filtered = filtered.filter((item: any) => {
        const caract =
          typeof item.caracteristicas === "string"
            ? JSON.parse(item.caracteristicas)
            : item.caracteristicas;

        if (!Array.isArray(caract)) return false;

        const matchBrand = processorBrand
          ? caract.some(
              (c) =>
                c.prop === "Fabricante de procesador" &&
                c.value?.toLowerCase() === processorBrand.toLowerCase(),
            )
          : true;

        const matchMemory = processorTipoMemoria
          ? caract.some(
              (c) =>
                c.prop === "Tipo de memoria interna" &&
                c.value?.toLowerCase() === processorTipoMemoria.toLowerCase(),
            )
          : true;

        const matchSocket = processorSocketProcesador
          ? caract.some(
              (c) =>
                c.prop === "Socket de procesador" &&
                c.value
                  ?.toLowerCase()
                  .includes(processorSocketProcesador.toLowerCase()),
            )
          : true;

        return matchBrand && matchMemory && matchSocket;
      });
    }

    const term = searchText.toLowerCase().trim();
    if (term.length >= 3) {
      filtered = filtered.filter((item: any) => {
        return (
          item.name?.toLowerCase().includes(term) ||
          item.description?.toLowerCase().includes(term) ||
          item.sku?.toLowerCase().includes(term) ||
          item.upc?.toLowerCase().includes(term) ||
          item.nameMarca?.toLowerCase().includes(term)
        );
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
    processorBrand,
    processorTipoMemoria,
    processorSocketProcesador,
    searchText,
    orderBy,
  ]);

  const paginatedProducts = useMemo(
    () => visibleProducts.slice(startIndex, endIndex),
    [visibleProducts, startIndex, endIndex],
  );

  const isFilterChangeRef = useRef(false);

  // Detectar cambios de filtro INICIADOS POR EL USUARIO y resetear la página.
  // Se omite durante la restauración desde URL (isRestoringRef=true) para evitar
  // que los filtros restaurados al navegar atrás/adelante fuercen page=1.
  useEffect(() => {
    const currentFilters = {
      marca,
      processorBrand,
      processorTipoMemoria,
      processorSocketProcesador,
      searchText,
      orderBy,
    };

    if (isRestoringRef.current) {
      prevFiltersRef.current = currentFilters;
      return;
    }

    const filtersChanged =
      JSON.stringify(currentFilters) !== JSON.stringify(prevFiltersRef.current);

    if (filtersChanged) {
      isFilterChangeRef.current = true;
      setPage(1);
      prevFiltersRef.current = currentFilters;
    }
  }, [
    marca,
    processorBrand,
    processorTipoMemoria,
    processorSocketProcesador,
    searchText,
    orderBy,
  ]);

  // Cuando el usuario cambia de página (paginación), hacer scroll al inicio
  // de los resultados. Se omite durante la restauración desde URL para no
  // interrumpir la posición de scroll que el sistema de restauración recuperará.
  useEffect(() => {
    if (isRestoringRef.current) {
      prevPageRef.current = page;
      return;
    }
    if (prevPageRef.current !== page) {
      if (!isFilterChangeRef.current && titleRef.current) {
        titleRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      isFilterChangeRef.current = false;
    }
    prevPageRef.current = page;
  }, [page]);

  useEffect(() => {
    return subscribeCatalogLiveSync(({ updates }) => {
      const applyList = (prev: ProductI[]) =>
        prev.map((item) => applyCatalogLiveUpdates(item, updates));
      setDataCopy(applyList);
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

    const handleUpdateCategoryBanner = async (dataUpdateCategoryBanner: {
      categoryId: string;
      url: string;
    }) => {
      if (dataUpdateCategoryBanner) {
        setBannerXCategoria((prev) => {
          return prev.map((banner) => {
            if (banner.category === dataUpdateCategoryBanner.categoryId) {
              return {
                ...banner,
                pathImg: dataUpdateCategoryBanner.url,
              };
            }
            return banner;
          });
        });
      }
    };

    socket.on("updateProductComponent", handlerUpdateProductComponent);
    socket.on("updateProduct", handlerUpdateProduct);
    socket.on("updateCategoryBanner", handleUpdateCategoryBanner);
    socketPagos?.current?.on("updatedStock", handleUpdatedStock);

    return () => {
      socket.off("updateProduct", handlerUpdateProduct);
      socket.off("updateProductComponent", handlerUpdateProductComponent);
      socket.off("updateCategoryBanner", handleUpdateCategoryBanner);
      socketPagos?.current?.off("updatedStock", handleUpdatedStock);
    };
  }, [socketServer.current, socketPagos?.current]);

  const ratingProgress = [
    { id: 1, rating: 5 },
    { id: 2, rating: 4 },
    { id: 3, rating: 3 },
    { id: 4, rating: 2 },
    { id: 5, rating: 1 },
  ];

  // ── Serializar TODOS los filtros activos en la URL ───────────────────────
  // Esto permite que las flechas del navegador (atrás/adelante) restauren el
  // estado completo de la página: página, marca, orden, filtros especiales y
  // texto de búsqueda. `updateURL` usa `router.replace` con `scroll:false`
  // para no interrumpir la posición de scroll del usuario.
  useEffect(() => {
    if (isRestoringRef.current) return;

    updateURL("/result-search-category", {
      // Contexto de búsqueda (claves base — siempre presentes)
      idProduct,
      name,
      categoryId,
      single,
      // Filtros de UX
      page: page > 1 ? page : undefined,
      marca: marca || undefined,
      order: filterValue || undefined,
      processorBrand: processorBrand || undefined,
      tipoMemoria: processorTipoMemoria || undefined,
      socketProcesador: processorSocketProcesador || undefined,
      search: searchText || undefined,
    });
  }, [
    page,
    marca,
    filterValue,
    processorBrand,
    processorTipoMemoria,
    processorSocketProcesador,
    searchText,
    idProduct,
    name,
    categoryId,
    single,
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
    const pageParam    = Number(get("page")) || 1;
    const marcaParam   = get("marca");
    const orderParam   = get("order") || "";
    const processorBrandParam      = get("processorBrand") as "INTEL" | "AMD" | null;
    const tipoMemoriaParam         = get("tipoMemoria") as "DDR4" | "DDR5" | null;
    const socketProcesadorParam    = get("socketProcesador") as "AM4" | "AM5" | null;
    const searchParam  = get("search") || "";

    // ── 1. Restaurar state ─────────────────────────────────────────────────
    setPage(pageParam);
    setMarca(marcaParam ? Number(marcaParam) : "");
    setFilterValue(orderParam);
    setOrderBy(orderParam);
    if (processorBrandParam) setProcessorBrand(processorBrandParam);
    if (tipoMemoriaParam)    setProcessorTipoMemoria(tipoMemoriaParam);
    if (socketProcesadorParam) setProcessorSocketProcesador(socketProcesadorParam);
    if (searchParam)         setSearchText(searchParam);

    // ── 2. Sincronizar refs de comparación ─────────────────────────────────
    // Los refs se actualizan sincrónicamente aquí. Cuando React dispare el
    // siguiente ciclo de efectos (tras el setState de arriba), los efectos de
    // filtro y paginación verán que los valores NO cambiaron respecto a los
    // refs → no resetean la página ni hacen scrollIntoView.
    const restoredFilters = {
      marca:                  marcaParam ? Number(marcaParam) : "",
      processorBrand:         processorBrandParam ?? null,
      processorTipoMemoria:   tipoMemoriaParam ?? null,
      processorSocketProcesador: socketProcesadorParam ?? null,
      searchText:             searchParam,
      orderBy:                orderParam,
    };
    prevFiltersRef.current = restoredFilters;
    prevPageRef.current    = pageParam;

    // ── 3. Finalizar fase de restauración ──────────────────────────────────
    // Marcar como "ya no estamos restaurando" para que los efectos de
    // filtro/paginación actúen normalmente desde ahora en adelante.
    isRestoringRef.current = false;

    // Evitar que el browser interfiera con nuestra restauración manual de scroll.
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
  }, []);

  const StyledTooltip = styled(({ className, ...props }: any) => (
    <Tooltip
      {...props}
      arrow
      classes={{ popper: className }}
      placement="bottom-start"
    />
  ))(() => ({
    [`& .MuiTooltip-tooltip`]: {
      backgroundColor: "#fff",
      color: "#000",
      borderRadius: 8,
      boxShadow: "0 2px 12px rgba(0,0,0,0.15)",
      padding: 12,
      minWidth: 260,
      maxWidth: "95vw",
    },
    [`& .MuiTooltip-arrow`]: {
      color: "#fff",
    },
  }));

  const calcPorcentaje = (
    product: ProductI,
    dataProducts: ProductI[],
    progressRating: any,
  ) => {
    const ratingCount = product.reviews.reduce((acc, item) => {
      if (item.rating === progressRating.rating) return acc + 1;
      return acc;
    }, 0);
    const totalRatingCount = dataProducts.reduce((acc, item) => {
      if (item.reviews) {
        return (
          acc +
          item.reviews.filter(
            (r) =>
              r.rating === progressRating.rating &&
              item.idProduct == product.idProduct,
          ).length
        );
      }
      return 0;
    }, 0);
    const percentage =
      totalRatingCount > 0 ? (ratingCount / totalRatingCount) * 100 : 0;
    return { percentage, rating: progressRating.rating };
  };

  const availableMarcas = useMemo(() => {
    if (!marcas?.length) return [];
    const marcaIds = new Set(
      dataCopy.map((product: any) => Number(product.marcaId)),
    );
    return (marcas as any[]).filter((marcaItem) =>
      marcaIds.has(Number(marcaItem.idMarca)),
    );
  }, [marcas, dataCopy]);

  const hasSidebar =
    single !== "1" &&
    availableMarcas.length > 0 &&
    availableMarcas[0]?.idMarca != null;

  const handleResetFilters = () => {
    if (dataCategories) {
      let findCategory = dataCategories.find(
        (categori) => Number(categori.idCategorie) === Number(categoryId),
      );
      if (findCategory && findCategory.name === "TARJETAS MADRE") {
        setProcessorBrand(null);
        setProcessorSocketProcesador(null);
      }

      if (findCategory && findCategory?.name === "MEMORIAS RAM Y FLASH") {
        setProcessorTipoMemoria(null);
      }
    }
    setMarca("");
    setOrderBy("");
    setFilterValue("");
    setSearchText("");
    // *** SOLUCIÓN 1: Reiniciar la página a 1 al resetear ***
    setPage(1);
    prevFiltersRef.current = {
      marca: "",
      processorBrand: null,
      processorTipoMemoria: null,
      processorSocketProcesador: null,
      searchText: "",
      orderBy: "",
    };
  };

  if (!isMounted) {
    return (
      <section className={styles.section}>
        <Alert severity="info">Cargando...</Alert>
      </section>
    );
  }

  return (
    <section className={styles.section}>
      {!loadingData && hasSidebar && (
        <div className={styles.mobileBottomBar}>
          <button
            className={styles.mobileBottomBtn}
            onClick={() => setSortMenuOpen(true)}
          >
            <MdArrowDropDown size={24} className={styles.mobileSortIcon} />
            <span className={styles.mobileSortLabel}>Ordenar</span>
          </button>
          <div className={styles.mobileBottomDivider} />
          <button
            className={styles.mobileBottomBtn}
            onClick={() => setSidebarOpen(true)}
          >
            <MdFilterList size={24} />
            <span>Filtrar</span>
          </button>
        </div>
      )}

      {(() => {
        let findNameCategory = dataCategories.find(
          (categorie) => Number(categorie?.idCategorie) === Number(categoryId),
        );

        if (findNameCategory) {
          let findImg = banners_x_categoria.find((banner: any) => {
            return banner.name === findNameCategory?.name;
          });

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
                {/* <div className="absolute inset-0 bg-white/5 pointer-events-none" /> */}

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
      {!loadingData ? (
        <div className={`mt-2 w-full ${hasSidebar ? styles.mainGrid : ""}`}>
          {hasSidebar && (
            <>
              <div
                className={`${styles.sidebarOverlay} ${sidebarOpen ? styles.overlayOpen : ""}`}
                onClick={() => setSidebarOpen(false)}
              />
              {sortMenuOpen && (
                <>
                  <div
                    className={styles.sidebarOverlay}
                    style={{ opacity: 1, visibility: 'visible', zIndex: 10002 }}
                    onClick={() => setSortMenuOpen(false)}
                  />
                  <div className={styles.mobileSortMenu}>
                    <div className={styles.mobileSortMenuHeader}>
                      <span style={{ fontWeight: 600, fontSize: '18px', color: '#1f2937' }}>Ordenar por</span>
                      <button 
                        onClick={() => setSortMenuOpen(false)}
                        style={{ background: 'transparent', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#6b7280' }}
                        aria-label="Cerrar"
                      >
                        &times;
                      </button>
                    </div>
                    <ul className={styles.mobileSortMenuList}>
                      {[
                        { label: 'Mayor Precio', value: '1' },
                        { label: 'Menor Precio', value: '2' },
                      ].map(opt => (
                        <li key={opt.value}>
                          <button
                            className={`${styles.mobileSortMenuOption} ${orderBy === opt.value ? styles.mobileSortMenuOptionActive : ''}`}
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
                </>
              )}

              <aside
                className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}
              >
                <div className={styles.sidebarMobileHeader}>
                  <span style={{ fontWeight: 600, fontSize: '18px', color: '#1f2937' }}>Filtros</span>
                  <button 
                    onClick={() => setSidebarOpen(false)}
                    style={{ background: 'transparent', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#6b7280' }}
                    aria-label="Cerrar"
                  >
                    &times;
                  </button>
                </div>
                <div className={styles.sidebarMobileOnlyContent}>
                  <div style={{ position: 'relative', width: '100%', marginBottom: '16px' }}>
                    <input
                      type="text"
                      placeholder="Buscar en resultados..."
                      onChange={(event) => setSearchText(event.currentTarget.value)}
                      value={searchText}
                      style={{
                        width: '100%',
                        height: '42px',
                        padding: '0 16px 0 38px',
                        borderRadius: '21px',
                        border: '1px solid #e5e7eb',
                        backgroundColor: '#f9fafb',
                        fontSize: '14px',
                        outline: 'none',
                        color: '#374151',
                        transition: 'all 0.2s',
                        boxSizing: 'border-box'
                      }}
                      onFocus={(e) => {
                        e.currentTarget.style.borderColor = '#bb3d4b';
                        e.currentTarget.style.backgroundColor = '#fff';
                        e.currentTarget.style.boxShadow = '0 0 0 3px rgba(187, 61, 75, 0.1)';
                      }}
                      onBlur={(e) => {
                        e.currentTarget.style.borderColor = '#e5e7eb';
                        e.currentTarget.style.backgroundColor = '#f9fafb';
                        e.currentTarget.style.boxShadow = 'none';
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
                      style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                    >
                      <circle cx="11" cy="11" r="8"></circle>
                      <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                  </div>
                    <div className={styles.viewModeToggle} style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className={`${styles.toggleBtn} ${viewMode === "square" ? styles.toggleBtnActive : ""}`}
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
                        className={`${styles.toggleBtn} ${viewMode === "rectangular" ? styles.toggleBtnActive : ""}`}
                        onClick={() => {
                          setViewMode("rectangular");
                          localStorage.setItem("viewMode", "rectangular");
                        }}
                        aria-label="Vista lista"
                      >
                        <Rows size={18} />
                      </button>
                    </div>
                  <hr style={{ margin: '16px 0' }} />
                </div>
                <button
                  className={styles.resetFilterBtn}
                  onClick={handleResetFilters}
                >
                  Resetear Filtro
                  <MdFilterList size={22} />
                </button>

                <span className={styles.sidebarTitle}>Marcas</span>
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
                            setMarca(Number(marca) === m.idMarca ? 0 : m.idMarca);
                          }}
                          style={{ display: "flex", alignItems: "center", cursor: "pointer", width: "100%", padding: "6px 0" }}
                        >
                          <input
                            type="radio"
                            id={`marca${m.idMarca}`}
                            name="marca"
                            value={m.idMarca ?? ""}
                            checked={Number(marca) === m.idMarca}
                            onChange={() => {}}
                            style={{ cursor: "pointer", pointerEvents: "none" }}
                          />
                          <span style={{ margin: "0 8px", flex: 1, userSelect: "none" }}>{m.name}</span>
                          <span style={{ margin: "0 4px", userSelect: "none" }}>
                            {`(${Number(
                              dataCopy.filter(
                                (item: any) => item.marcaId == m.idMarca,
                              ).length,
                            ).toLocaleString()})`}
                          </span>
                        </label>
                      </li>
                    ))}
                </ul>
                {dataCategories.find(
                  (categorie) =>
                    Number(categorie?.idCategorie) === Number(categoryId),
                )?.name === "MEMORIAS RAM Y FLASH" && (
                    <div style={{ marginTop: 12 }}>
                      <span className={styles?.sidebarTitle}>
                        {"Tipo de memoria interna".toUpperCase()}
                      </span>
                      <ul className={styles.marcaList}>
                        {(["DDR4", "DDR5"] as const).map((tipoMemoria) => {
                          const lengthBrand = dataCopy.filter((item) => {
                            const caract =
                              typeof item?.caracteristicas === "string"
                                ? JSON.parse(item.caracteristicas)
                                : item.caracteristicas;
                            if (!Array.isArray(caract)) return false;
                            return caract.some(
                              (c) =>
                                c.prop === "Tipo de memoria interna" &&
                                c.value?.toLowerCase() ===
                                tipoMemoria.toLowerCase(),
                            );
                          }).length;

                          return (
                            <li key={tipoMemoria}>
                              <label
                                htmlFor={`tipo-memoria-${tipoMemoria.toLowerCase()}`}
                                className={styles.marcaLabel}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (lengthBrand === 0) return;
                                  setProcessorTipoMemoria(processorTipoMemoria === tipoMemoria ? null : tipoMemoria);
                                }}
                                style={{ display: "flex", alignItems: "center", cursor: lengthBrand === 0 ? "not-allowed" : "pointer", width: "100%", padding: "6px 0", opacity: lengthBrand === 0 ? 0.5 : 1 }}
                              >
                                <input
                                  type="radio"
                                  id={`tipo-memoria-${tipoMemoria.toLowerCase()}`}
                                  name="tipo-memoria"
                                  checked={processorTipoMemoria === tipoMemoria}
                                  disabled={lengthBrand === 0}
                                  value={tipoMemoria === "DDR4" ? 1 : 2}
                                  onChange={() => {}}
                                  style={{ cursor: lengthBrand === 0 ? "not-allowed" : "pointer", pointerEvents: "none" }}
                                />
                                <span style={{ margin: "0 8px", flex: 1, userSelect: "none" }}>
                                  {tipoMemoria}
                                </span>
                                <span style={{ margin: "0 4px", userSelect: "none" }}>
                                  {`(${Number(lengthBrand).toLocaleString()})`}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                {dataCategories.find(
                  (categorie) =>
                    Number(categorie?.idCategorie) === Number(categoryId),
                )?.name === "TARJETAS MADRE" && (
                    <div style={{ marginTop: 12 }}>
                      <span className={styles.sidebarTitle}>
                        Marca del procesador
                      </span>
                      <ul className={styles.marcaList}>
                        {(["INTEL", "AMD"] as const).map((brand) => {
                          const lengthBrand = dataCopy.filter((item: any) => {
                            const caract =
                              typeof item?.caracteristicas === "string"
                                ? JSON.parse(item.caracteristicas)
                                : item.caracteristicas;
                            if (!Array.isArray(caract)) return false;
                            return caract.some(
                              (c: any) =>
                                c.prop === "Fabricante de procesador" &&
                                c.value?.toLowerCase() === brand.toLowerCase(),
                            );
                          }).length;

                          return (
                            <li key={brand}>
                              <label
                                htmlFor={`marca-procesador-madre-${brand.toLowerCase()}`}
                                className={styles.marcaLabel}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (lengthBrand === 0) return;
                                  setProcessorBrand(processorBrand === brand ? null : brand);
                                }}
                                style={{ display: "flex", alignItems: "center", cursor: lengthBrand === 0 ? "not-allowed" : "pointer", width: "100%", padding: "6px 0", opacity: lengthBrand === 0 ? 0.5 : 1 }}
                              >
                                <input
                                  type="radio"
                                  id={`marca-procesador-madre-${brand.toLowerCase()}`}
                                  name="marca-procesador"
                                  checked={processorBrand === brand}
                                  disabled={lengthBrand === 0}
                                  value={brand === "INTEL" ? 1 : 2}
                                  onChange={() => {}}
                                  style={{ cursor: lengthBrand === 0 ? "not-allowed" : "pointer", pointerEvents: "none" }}
                                />
                                <span style={{ margin: "0 8px", flex: 1, userSelect: "none" }}>{brand}</span>
                                <span style={{ margin: "0 4px", userSelect: "none" }}>
                                  {`(${Number(lengthBrand).toLocaleString()})`}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                {dataCategories.find(
                  (categorie) =>
                    Number(categorie?.idCategorie) === Number(categoryId),
                )?.name === "TARJETAS MADRE" && (
                    <div style={{ marginTop: 12 }}>
                      <span className={styles.sidebarTitle}>
                        Socket del procesador
                      </span>
                      <ul className={styles.marcaList}>
                        {(["AM4", "AM5"] as const).map((socketProcesador) => {
                          const lengthSocketProcesador = dataCopy.filter(
                            (item) => {
                              const caract =
                                typeof item?.caracteristicas === "string"
                                  ? JSON.parse(item.caracteristicas)
                                  : item.caracteristicas;
                              if (!Array.isArray(caract)) return false;
                              return caract.some(
                                (c: any) =>
                                  c.prop === "Socket de procesador" &&
                                  c.value
                                    ?.toLowerCase()
                                    .includes(socketProcesador.toLowerCase()),
                              );
                            },
                          ).length;

                          return (
                            <li key={socketProcesador}>
                              <label
                                htmlFor={`socket-procesador-${socketProcesador.toLowerCase()}`}
                                className={styles.marcaLabel}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (lengthSocketProcesador === 0) return;
                                  setProcessorSocketProcesador(processorSocketProcesador === socketProcesador ? null : socketProcesador);
                                }}
                                style={{ display: "flex", alignItems: "center", cursor: lengthSocketProcesador === 0 ? "not-allowed" : "pointer", width: "100%", padding: "6px 0", opacity: lengthSocketProcesador === 0 ? 0.5 : 1 }}
                              >
                                <input
                                  type="radio"
                                  id={`socket-procesador-${socketProcesador.toLowerCase()}`}
                                  name="socket-procesador"
                                  checked={
                                    processorSocketProcesador === socketProcesador
                                  }
                                  disabled={lengthSocketProcesador === 0}
                                  value={socketProcesador === "AM4" ? 1 : 2}
                                  onChange={() => {}}
                                  style={{ cursor: lengthSocketProcesador === 0 ? "not-allowed" : "pointer", pointerEvents: "none" }}
                                />
                                <span style={{ margin: "0 8px", flex: 1, userSelect: "none" }}>
                                  {socketProcesador}
                                </span>
                                <span style={{ margin: "0 4px", userSelect: "none" }}>
                                  {`(${Number(lengthSocketProcesador).toLocaleString()})`}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
              </aside>
            </>
          )}

          <div className={styles.mainContent}>
            <h3 className={styles.categoryTitle} ref={titleRef}>
              {visibleProducts.length > 0 ? (visibleProducts[0] as any).nameCategoria : ""}
            </h3>

            {dataCopy && dataCopy.length > 0 && (
              <>
                <div className={styles.searchBar}>
                  <input
                    type="text"
                    placeholder="Buscar..."
                    className={styles.searchInput}
                    onChange={(event) =>
                      setSearchText(event.currentTarget.value)
                    }
                    value={searchText}
                  />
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
                        <LayoutGrid size={18} />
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
                        <Rows size={18} />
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
              {visibleProducts && visibleProducts?.length > 0 && (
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
                            {/* Favorito */}
                            <div>
                              <button
                                disabled={
                                  loadingToogleFavorite[Number(item?.idProduct)]
                                }
                                onClick={async () => {
                                  let isFavorite = (item as any)?.isFavorite;
                                  setLoadingToogleFavorite((prev) => ({
                                    ...prev,
                                    [item?.idProduct]: true,
                                  }));
                                  await handleToggleFavorites(
                                    isFavorite,
                                    Number(item?.idProduct),
                                    setDataCopy,
                                    setDataCopy,
                                  );
                                  setLoadingToogleFavorite((prev) => ({
                                    ...prev,
                                    [item?.idProduct]: false,
                                  }));
                                }}
                                aria-label={
                                  (item as any)?.isFavorite
                                    ? "Quitar de favoritos"
                                    : "Agregar a favoritos"
                                }
                                className={`
            group relative flex h-9 w-9 items-center justify-center
            rounded-[8px] border-none backdrop-blur-sm
            transition-all duration-200 active:scale-95
            ${(item as any)?.isFavorite
                                    ? "bg-red-900/70 text-red-300 shadow-[inset_0_0_0_1px_rgba(248,113,113,0.5)] hover:bg-red-700/85 hover:text-white"
                                    : "bg-black/55 text-red-400 shadow-[inset_0_0_0_1px_rgba(248,113,113,0.25)] hover:bg-red-800/75 hover:text-white"
                                  }
          `}
                              >
                                <Heart
                                  size={16}
                                  className="transition-transform duration-150 group-active:scale-90"
                                  fill={
                                    (item as any)?.isFavorite
                                      ? "currentColor"
                                      : "none"
                                  }
                                  strokeWidth={(item as any)?.isFavorite ? 0 : 1.75}
                                />
                              </button>
                            </div>

                            {/* Compartir */}
                            <button
                              title="Compartir"
                              onClick={async () => {
                                await handleShare(getShareProductUrl(item?.idProduct));
                              }}
                              aria-label="Compartir"
                              className="
          group relative flex h-9 w-9 items-center justify-center
          rounded-[8px] border-none backdrop-blur-sm
          bg-slate-900/55 text-yellow-400
          shadow-[inset_0_0_0_1px_rgba(96,165,250,0.2)]
          transition-all duration-200
          hover:bg-blue-800/75 hover:text-white
          active:scale-95
        "
                            >
                              <Share2
                                size={16}
                                className="transition-transform duration-150 group-active:scale-90"
                                strokeWidth={1.75}
                              />
                            </button>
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
                                const promedioRating =
                                  item.reviews.length > 0
                                    ? item.reviews.reduce(
                                      (sum: any, review: any) =>
                                        sum + review.rating,
                                      0,
                                    ) / item.reviews.length
                                    : 0;
                                return (
                                  <div className={styles.squareRatingRow}>
                                    <Rating
                                      name="simple-controlled-square"
                                      max={5}
                                      readOnly
                                      value={promedioRating}
                                      size="small"
                                      sx={{ color: "#BB3D4B" }}
                                    />
                                    <span className={styles.squareReviewCount}>
                                      ({item.reviews.length})
                                    </span>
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
                                  if (
                                    (item?.isPC == 0 || item?.isPc == 0) &&
                                    item?.product_stock!.length > 0 &&
                                    Number(item?.providerId) != 1
                                  ) {
                                    setDataModal({
                                      isOpen: true,
                                      message: (
                                        <div className="border">
                                          <BranchSelector
                                            productSelected={item}
                                          />
                                        </div>
                                      ),
                                      title: "",
                                      type: "success",
                                      showActions: false,
                                      onClose: () =>
                                        setDataModal((prev) => ({
                                          ...prev,
                                          isOpen: false,
                                        })),
                                      onConfirm: () =>
                                        setDataModal((prev) => ({
                                          ...prev,
                                          isOpen: false,
                                        })),
                                    });
                                  } else {
                                    handleAddProductCart(item);
                                  }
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
                                    <MdShoppingCart size={14} color="white" />
                                  </>
                                )}
                              </button>

                              <button
                                className={styles.squareBuyNowBtn}
                                disabled={item?.stock === 0}
                                onClick={() => handleComprarAhora(item)}
                              >
                                {item?.stock !== 0 ? "Comprar" : "No disponible"}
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
                        <div
                          className="flex justify-end"
                          style={{ marginLeft: "auto" }}
                        >
                          {/* Favorito */}
                          <div>
                            <button
                              disabled={
                                loadingToogleFavorite[Number(item?.idProduct)]
                              }
                              onClick={async () => {
                                let isFavorite = (item as any)?.isFavorite;
                                setLoadingToogleFavorite((prev) => ({
                                  ...prev,
                                  [item?.idProduct]: true,
                                }));
                                await handleToggleFavorites(
                                  isFavorite,
                                  Number(item?.idProduct),
                                  setDataCopy,
                                  setDataCopy,
                                );
                                setLoadingToogleFavorite((prev) => ({
                                  ...prev,
                                  [item?.idProduct]: false,
                                }));
                              }}
                              aria-label={
                                (item as any)?.isFavorite
                                  ? "Quitar de favoritos"
                                  : "Agregar a favoritos"
                              }
                              className={`
        group relative flex h-10 w-10 items-center justify-center
        rounded-[10px] border-none backdrop-blur-sm
        transition-all duration-200 active:scale-95
        ${(item as any)?.isFavorite
                                  ? "bg-red-900/70 text-red-300 shadow-[inset_0_0_0_1px_rgba(248,113,113,0.5)] hover:bg-red-700/85 hover:text-white hover:shadow-[inset_0_0_0_1px_rgba(248,113,113,0.6),0_4px_14px_rgba(185,28,28,0.4)]"
                                  : "bg-black/55 text-red-400 shadow-[inset_0_0_0_1px_rgba(248,113,113,0.25)] hover:bg-red-800/75 hover:text-white hover:shadow-[inset_0_0_0_1px_rgba(248,113,113,0.5),0_4px_14px_rgba(185,28,28,0.35)]"
                                }
      `}
                            >
                              <Heart
                                size={18}
                                className="transition-transform duration-150 group-active:scale-90"
                                fill={
                                  (item as any)?.isFavorite
                                    ? "currentColor"
                                    : "none"
                                }
                                strokeWidth={(item as any)?.isFavorite ? 0 : 1.75}
                              />
                            </button>
                          </div>

                          {/* Compartir */}
                          <button
                            title="Compartir"
                            onClick={async () => {
                              await handleShare(getShareProductUrl(item?.idProduct));
                            }}
                            aria-label="Compartir"
                            className="
      group relative flex h-10 w-10 items-center justify-center
      rounded-[10px] border-none backdrop-blur-sm
      bg-slate-900/55 text-yellow-400
      shadow-[inset_0_0_0_1px_rgba(96,165,250,0.2)]
      transition-all duration-200
      hover:bg-blue-800/75 hover:text-white
      hover:shadow-[inset_0_0_0_1px_rgba(96,165,250,0.5),0_4px_14px_rgba(29,78,216,0.35)]
      active:scale-95
    "
                          >
                            <Share2
                              size={18}
                              className="transition-transform duration-150 group-active:scale-90"
                              strokeWidth={1.75}
                            />
                          </button>
                        </div>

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
                                <div>
                                  {item?.upc && (
                                    <div
                                      style={{
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 4,
                                      }}
                                    >
                                      <span style={{ color: "#808080" }}>
                                        SKU: {item.sku}
                                      </span>
                                      <span style={{ fontWeight: "bold" }}>
                                        UPC:
                                        <span
                                          style={{
                                            fontWeight: "normal",
                                            marginLeft: 4,
                                          }}
                                        >
                                          {item.upc}
                                        </span>
                                      </span>
                                    </div>
                                  )}
                                </div>

                                {(() => {
                                  const promedioRating =
                                    item.reviews.length > 0
                                      ? item.reviews.reduce(
                                        (sum: any, review: any) =>
                                          sum + review.rating,
                                        0,
                                      ) / item.reviews.length
                                      : 0;
                                  return (
                                    <div
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 8,
                                        flexWrap: "wrap",
                                      }}
                                    >
                                      <Rating
                                        name="simple-controlled"
                                        max={5}
                                        readOnly
                                        value={promedioRating}
                                        size="medium"
                                        sx={{ color: "#BB3D4B" }}
                                      />
                                      <div
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                        }}
                                      >
                                        <StyledTooltip
                                          title={
                                            <div style={{ width: "100%" }}>
                                              <Box>
                                                <div
                                                  style={{
                                                    display: "flex",
                                                    alignItems: "center",
                                                  }}
                                                >
                                                  <Rating
                                                    value={promedioRating} // Usar promedioRating calculado
                                                    readOnly
                                                    size="medium"
                                                    precision={0.5}
                                                    sx={{ color: "#BB3D4B" }}
                                                  />
                                                  <span
                                                    style={{
                                                      color: "#666",
                                                      fontWeight: "bold",
                                                      fontSize: 18,
                                                      marginLeft: 8,
                                                    }}
                                                  >
                                                    {item.reviews.length.toLocaleString()}{" "}
                                                    Opiniones
                                                  </span>
                                                </div>
                                                <div style={{ marginTop: 8 }}>
                                                  <span
                                                    style={{
                                                      color: "#808080",
                                                      fontSize: 16,
                                                    }}
                                                  >
                                                    {promedioRating.toFixed(1)}{" "}
                                                    estrellas
                                                  </span>
                                                </div>
                                                <div style={{ marginTop: 12 }}>
                                                  {ratingProgress.map(
                                                    (progressRating) => (
                                                      <div
                                                        key={progressRating.id}
                                                        style={{
                                                          display: "flex",
                                                          alignItems: "center",
                                                          marginBottom: 8,
                                                        }}
                                                      >
                                                        <div
                                                          style={{
                                                            width: 200,
                                                            height: 15,
                                                            borderRadius: 5,
                                                            background: "#E7E7E7",
                                                            position: "relative",
                                                            overflow: "hidden",
                                                          }}
                                                        >
                                                          <div
                                                            style={{
                                                              width: `${calcPorcentaje(item, dataCopy, progressRating).percentage}%`,
                                                              height: 15,
                                                              background:
                                                                "#BB3D4B",
                                                              borderRadius: 5,
                                                            }}
                                                          />
                                                        </div>
                                                        <span
                                                          style={{
                                                            fontSize: 15,
                                                            color: "#606060",
                                                            fontWeight: "bold",
                                                            margin: "0 8px",
                                                          }}
                                                        >
                                                          {
                                                            calcPorcentaje(
                                                              item,
                                                              dataCopy,
                                                              progressRating,
                                                            ).rating
                                                          }
                                                        </span>
                                                        <MdStar
                                                          color="#ccc"
                                                          size={20}
                                                        />
                                                        <span
                                                          style={{
                                                            color: "#ccc",
                                                            fontSize: 13,
                                                            marginLeft: 4,
                                                          }}
                                                        >
                                                          (
                                                          {item.reviews.reduce(
                                                            (
                                                              acc: any,
                                                              r: any,
                                                            ) => {
                                                              if (
                                                                r.rating ===
                                                                progressRating.rating
                                                              )
                                                                return acc + 1;
                                                              return acc;
                                                            },
                                                            0,
                                                          )}
                                                          )
                                                        </span>
                                                      </div>
                                                    ),
                                                  )}
                                                  <a
                                                    role="button"
                                                    onClick={() =>
                                                      onRouterLink(
                                                        `/review?idProduct=${item.idProduct}`,
                                                      )
                                                    }
                                                    style={{
                                                      display: "block",
                                                      color: "#BB3D4B",
                                                      textAlign: "center",
                                                      fontSize: 17,
                                                      textDecoration: "none",
                                                      cursor: "pointer",
                                                    }}
                                                  >
                                                    Ver todas las (
                                                    {item.reviews.length.toLocaleString()}
                                                    ) opiniones
                                                  </a>
                                                </div>
                                              </Box>
                                            </div>
                                          }
                                        >
                                          <button
                                            style={{
                                              display: "flex",
                                              justifyContent: "center",
                                              alignItems: "center",
                                              border: "1px solid #ccc",
                                              borderRadius: 2,
                                              width: 20,
                                              height: 20,
                                              marginLeft: 5,
                                              background: "transparent",
                                              cursor: "pointer",
                                              flexShrink: 0,
                                            }}
                                          >
                                            <MdArrowDropDown
                                              size={10}
                                              color="gray"
                                            />
                                          </button>
                                        </StyledTooltip>
                                        <a
                                          style={{
                                            marginLeft: 5,
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          {item.reviews.length.toLocaleString()}{" "}
                                          opiniones
                                        </a>
                                      </div>
                                    </div>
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
                                          typeof item?.caracteristicas ===
                                            "string"
                                            ? JSON.parse(item.caracteristicas)
                                            : item?.caracteristicas;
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
                                          <span>
                                            Sin características disponibles
                                          </span>
                                        );
                                      } catch (e) {
                                        return (
                                          <span>
                                            Sin características disponibles
                                          </span>
                                        );
                                      }
                                    })()
                                  ) : (
                                    <span>Sin características disponibles</span>
                                  )}
                                </div>

                                <div style={{ padding: "0 12px" }}>
                                  <span
                                    style={{ fontSize: 20, fontWeight: "bold" }}
                                  >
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
                                  {/* === BOTÓN CORREGIDO === */}
                                  <button
                                    disabled={
                                      loadingAddProductCar[item.idProduct] ||
                                      item.stock == 0
                                    }
                                    className={`${styles.addToCartBtn} bg-[#BB3D4B] text-white px-4 py-2 rounded flex items-center gap-2`}
                                    onClick={() => {
                                      if (
                                        (item?.isPC == 0 || item?.isPc == 0) &&
                                        item?.product_stock!.length > 0 &&
                                        Number(item?.providerId) != 1
                                      ) {
                                        setDataModal({
                                          isOpen: true,
                                          message: (
                                            <div className="border">
                                              <BranchSelector
                                                productSelected={item}
                                              />
                                            </div>
                                          ),
                                          title: "",
                                          type: "success",
                                          showActions: false,
                                          onClose: () =>
                                            setDataModal((prev) => ({
                                              ...prev,
                                              isOpen: false,
                                            })),
                                          onConfirm: () =>
                                            setDataModal((prev) => ({
                                              ...prev,
                                              isOpen: false,
                                            })),
                                        });
                                      } else {
                                        handleAddProductCart(item);
                                      }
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
                                        <MdShoppingCart size={20} color="white" />
                                      </>
                                    )}
                                  </button>
                                  {/* === FIN DEL BOTÓN CORREGIDO === */}

                                  <button
                                    className={`w-full bg-[#BB3D4B] text-white px-4 py-1 rounded flex items-center justify-center mt-2`}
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
                <Alert severity="info">Sin contenido disponible</Alert>
              )}
            </div>
          </div>
        </div>
      ) : (
        <Alert severity="info">Cargando...</Alert> // Mensaje más claro mientras carga
      )}

      {visibleProducts.length > 0 && (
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
