"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { Search, X, History, ShoppingCart } from "lucide-react";
import styles from "./advancedSearchOverlay.module.css";
import useEnterpriseSearch from "@/app/hooks/useEnterpriseSearch";
import ProductI from "@/app/interfaces/products/product.interface";
import useService from "@/app/services/useService";
import { getSearchHistory, addSearchHistory, setSearchDraft, removeSearchHistory, clearSearchHistory } from "@/app/utils/searchStorage";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import EmptyState from "@/app/components/emptyState/EmptyState";
import { highlightMatch } from "@/app/utils/searchHighlight";
import { withPreservedOrder } from "@/app/utils/preserveOrder";
import { normalizeSearchTerm } from "@/app/utils/searchNormalization";
import { isActiveCatalogSearchHit } from "@/app/utils/catalogSearchVisibility";
import { productCatalogText } from "@/app/utils/catalogText";
import { textHasBrand } from "@/app/arma-tu-pc-gamer/brandMatch";
import useDebounced from "@/app/hooks/useDebounced";

interface AdvancedSearchOverlayProps {
  inputValue: string;
  setInputValue: (val: string) => void;
  onClose: () => void;
}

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

const AdvancedSearchOverlay: React.FC<AdvancedSearchOverlayProps> = ({
  inputValue,
  setInputValue,
  onClose,
}) => {
  const { onRouterLink, formatCurrency } = useService();
  const debouncedInput = useDebounced(inputValue, 300);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<"relevance" | "price_asc" | "price_desc">("relevance");
  const [historyCounter, setHistoryCounter] = useState(0);

  useEffect(() => {
    setSearchDraft(inputValue);
  }, [inputValue]);

  const { data: searchResultsRaw = [], isLoading, isError } = useEnterpriseSearch(
    debouncedInput,
    { debounceMs: 0 },
  );
  
  // Fake recommended products to show in empty state
  const { data: recommendedProductsRaw = [], isLoading: isLoadingRec } =
    useEnterpriseSearch("pc", { debounceMs: 0 });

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

  const recommendedProducts = useMemo(() => {
    const seen = new Set<string>();
    return recommendedProductsRaw
      .filter((item: ProductI) => isActiveCatalogSearchHit(item))
      .filter((item: ProductI) => {
        const id = String(item.idProduct);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .slice(0, 4); // Only show top 4 recommended
  }, [recommendedProductsRaw]);

  const availableBrands = useMemo(() => {
    const brandsMap = new Map<string, { id: string; name: string; count: number }>();
    searchResults.forEach((p: any) => {
      if (p.marcaId && p.nameMarca) {
        const id = String(p.marcaId);
        if (!brandsMap.has(id)) {
          brandsMap.set(id, { id, name: p.nameMarca, count: 0 });
        }
      }
    });
    const known = Array.from(brandsMap.values());
    searchResults.forEach((p: any) => {
      const text = productCatalogText(p);
      known.forEach((brand) => {
        if (String(p.marcaId) === brand.id || textHasBrand(brand.name, text)) {
          brand.count++;
        }
      });
    });
    return known.filter((brand) => brand.count > 0).sort((a, b) => b.count - a.count);
  }, [searchResults]);

  const availableCategories = useMemo(() => {
    const catMap = new Map<string, { id: string; name: string; count: number }>();
    searchResults.forEach((p: any) => {
      const categoryLabel =
        p.categoryName || p.nameCategory || p.categories?.name;
      if (p.categoryId && categoryLabel) {
        const id = String(p.categoryId);
        if (!catMap.has(id)) {
          catMap.set(id, { id, name: categoryLabel, count: 0 });
        }
        catMap.get(id)!.count++;
      }
    });
    return Array.from(catMap.values()).sort((a, b) => b.count - a.count);
  }, [searchResults]);

  const filteredResults = useMemo(() => {
    let results = searchResults;

    if (selectedBrands.length > 0) {
      results = results.filter((p: any) =>
        selectedBrands.some((id) => {
          if (String(p.marcaId) === id) return true;
          const brand = availableBrands.find((item) => item.id === id);
          return brand ? textHasBrand(brand.name, productCatalogText(p)) : false;
        }),
      );
    }

    if (selectedCategories.length > 0) {
      results = results.filter((p: any) => selectedCategories.includes(String(p.categoryId)));
    }

    if (sortBy === "price_asc") {
      results = [...results].sort((a: any, b: any) => Number(a.price) - Number(b.price));
    } else if (sortBy === "price_desc") {
      results = [...results].sort((a: any, b: any) => Number(b.price) - Number(a.price));
    }

    return results;
  }, [searchResults, selectedBrands, selectedCategories, sortBy, availableBrands]);

  const recentSearches = useMemo(() => {
    const term = normalizeSearchTerm(debouncedInput).trim();
    return getSearchHistory()
      .filter((item) => !term || normalizeSearchTerm(item).includes(term))
      .slice(0, 10);
  }, [debouncedInput, historyCounter]);

  const popularSearches = ["gabinete", "monitor", "ssd", "rtx 4060", "micro sd", "disco duro", "imou", "laptop", "teclado", "fuente de poder"];

  const handleNavigate = (term: string, singleProduct?: ProductI) => {
    const searchTerm = term.trim();
    if (searchTerm) addSearchHistory(searchTerm);
    onClose();

    if (singleProduct) {
      onRouterLink(
        buildResultsUrl({
          idProduct: singleProduct.idProduct,
          name: searchTerm || singleProduct.name,
          categoryId: singleProduct.categoryId,
          single: true,
        }),
      );
    } else {
      onRouterLink(buildResultsUrl({ name: searchTerm }));
    }
  };

  const activeSearchTerm = inputValue.trim() || debouncedInput.trim();

  const toggleBrand = (id: string) => {
    setSelectedBrands((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className={styles.dropdownContainer}>
      <button 
        className={styles.closeDropdownBtn} 
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Cerrar búsqueda"
      >
        <X size={20} />
      </button>
      <div className={styles.content}>
        {debouncedInput.trim().length < 3 ? (
          <div className={styles.defaultView}>
            {/* Header: Últimas búsquedas */}
            {recentSearches.length > 0 && (
              <div className={styles.recentSearchesWrapper}>
                <div className={styles.recentSearchesHeader}>
                  <span className={styles.sectionTitle}>Últimas búsquedas:</span>
                </div>
                <div className={styles.recentSearchesPills}>
                  {recentSearches.map((term, idx) => (
                    <div 
                      key={idx} 
                      className={styles.pillBtn} 
                      onClick={() => handleNavigate(term)}
                    >
                      {term} <button className={styles.pillCloseWrapper} onClick={(e) => {
                         e.preventDefault();
                         e.stopPropagation();
                         removeSearchHistory(term);
                         setHistoryCounter((c) => c + 1);
                      }}><X size={14} className={styles.pillClose} /></button>
                    </div>
                  ))}
                  {recentSearches.length > 0 && (
                    <button className={styles.clearAllBtn} onClick={(e) => {
                         e.stopPropagation();
                         clearSearchHistory();
                         setHistoryCounter((c) => c + 1);
                    }}>
                      Eliminar todas
                    </button>
                  )}
                </div>
              </div>
            )}
            
            <div className={styles.twoColumnLayout}>
              {/* Columna Izquierda: Búsquedas Populares */}
              <div className={styles.popularSearchesCol}>
                <h4 className={styles.sectionTitle}>Búsquedas populares</h4>
                <ul className={styles.popularList}>
                  {popularSearches.map((term, idx) => (
                    <li key={idx} onClick={() => handleNavigate(term)}>
                      {term}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Columna Derecha: Productos Recomendados */}
              <div className={styles.recommendedProductsCol}>
                <h4 className={styles.sectionTitle}>Productos recomendados</h4>
                {isLoadingRec ? (
                  <div className={styles.loadingWrapper}>
                     <span className="the-spinner block mx-auto w-6 h-6 rounded-full border-4 border-[var(--app-brand)] border-t-transparent animate-spin"></span>
                  </div>
                ) : (
                  <div className={styles.recommendedGrid}>
                    {recommendedProducts.map((product: ProductI) => (
                      <div
                        key={product.idProduct}
                        className={styles.productCardRec}
                        onClick={() => handleNavigate(activeSearchTerm, product)}
                      >
                        <ImgWithFallback
                          src={(product as any).image_url?.[0] ?? product.imageUrl?.[0] ?? "/imagen-no-encontrada.png"}
                          alt={product.name}
                          className={styles.productImageRec}
                        />
                        <h5 className={styles.productName}>{product.name}</h5>
                        <span className={styles.productPrice}>{formatCurrency(Number(product.price))}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.searchResultsView}>
            {/* Sidebar Filters */}
            <div className={styles.sidebar}>
              {availableCategories.length > 0 && (
                <div className={styles.filterSection}>
                  <h4 className={styles.filterTitle}>Categorías</h4>
                  <ul className={styles.filterList}>
                    {availableCategories.slice(0, 8).map((cat) => (
                      <li key={cat.id} className={styles.filterItem}>
                        <label className={styles.filterLabel}>
                          <input
                            type="checkbox"
                            checked={selectedCategories.includes(cat.id)}
                            onChange={() => toggleCategory(cat.id)}
                          />
                          <span style={{ textTransform: "lowercase", display: "inline-block" }}>
                            {cat.name}
                          </span>
                        </label>
                        <span className={styles.filterCount}>{cat.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {availableBrands.length > 0 && (
                <div className={styles.filterSection}>
                  <h4 className={styles.filterTitle}>Marcas</h4>
                  <ul className={styles.filterList}>
                    {availableBrands.slice(0, 8).map((brand) => (
                      <li key={brand.id} className={styles.filterItem}>
                        <label className={styles.filterLabel}>
                          <input
                            type="checkbox"
                            checked={selectedBrands.includes(brand.id)}
                            onChange={() => toggleBrand(brand.id)}
                          />
                          <span>{brand.name}</span>
                        </label>
                        <span className={styles.filterCount}>{brand.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Main Results Area */}
            <div className={styles.mainArea}>
              <div className={styles.resultsHeader}>
                <span className={styles.resultsCount}>
                  <strong>{filteredResults.length}</strong> resultados
                </span>
                <select
                  className={styles.sortSelect}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                >
                  <option value="relevance">Ordenados por: Relevancia</option>
                  <option value="price_asc">Menor precio</option>
                  <option value="price_desc">Mayor precio</option>
                </select>
              </div>

              <div className={styles.resultsGridWrapper}>
                {isLoading ? (
                  <div className={styles.loadingWrapper}>
                    <span className="the-spinner block mx-auto w-8 h-8 rounded-full border-4 border-[var(--app-brand)] border-t-transparent animate-spin"></span>
                    <span>Buscando...</span>
                  </div>
                ) : isError ? (
                  <EmptyState
                    title="No se pudo buscar"
                    description="Hubo un problema al consultar productos. Revisa tu conexión e intenta de nuevo."
                    icon="search"
                    compact
                  />
                ) : filteredResults.length > 0 ? (
                  <div className={styles.resultsGrid}>
                    {filteredResults.map((product: ProductI) => (
                      <div
                        key={product.idProduct}
                        className={styles.productCard}
                        onClick={() => handleNavigate(activeSearchTerm, product)}
                      >
                        <ImgWithFallback
                          src={(product as any).image_url?.[0] ?? product.imageUrl?.[0] ?? "/imagen-no-encontrada.png"}
                          alt={product.name}
                          className={styles.productImage}
                        />
                        <h5 className={styles.productName}>{product.name}</h5>
                        <span className={styles.productPrice}>{formatCurrency(Number(product.price))}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Sin resultados"
                    description="No se encontraron productos con esa búsqueda."
                    icon="search"
                    compact
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdvancedSearchOverlay;
