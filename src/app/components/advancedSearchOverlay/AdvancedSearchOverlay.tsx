"use client";

import React, { useMemo, useState, useEffect, useRef } from "react";
import { Search, X, History, ShoppingCart } from "lucide-react";
import styles from "./advancedSearchOverlay.module.css";
import useEnterpriseSearch from "@/app/hooks/useEnterpriseSearch";
import ProductI from "@/app/interfaces/products/product.interface";
import useService from "@/app/services/useService";
import { getSearchHistory, addSearchHistory, setSearchDraft } from "@/app/utils/searchStorage";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import { highlightMatch } from "@/app/utils/searchHighlight";
import { withPreservedOrder } from "@/app/utils/preserveOrder";

interface AdvancedSearchOverlayProps {
  initialValue: string;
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
  return withPreservedOrder(`/result-search-category?${query.toString()}`);
};

const AdvancedSearchOverlay: React.FC<AdvancedSearchOverlayProps> = ({
  initialValue,
  onClose,
}) => {
  const { onRouterLink, formatCurrency } = useService();
  const [inputValue, setInputValue] = useState(initialValue);
  const [debouncedInput, setDebouncedInput] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<"relevance" | "price_asc" | "price_desc">("relevance");

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedInput(inputValue);
      setSearchDraft(inputValue);
    }, 300);
    return () => clearTimeout(handler);
  }, [inputValue]);

  const { data: searchResultsRaw = [], isLoading } = useEnterpriseSearch(debouncedInput);

  const searchResults = useMemo(() => {
    const seen = new Set<string>();
    return searchResultsRaw
      .filter((item: ProductI) => Number(item.stock) > 0)
      .filter((item: ProductI) => {
        const id = String(item.idProduct);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
  }, [searchResultsRaw]);

  // Extract unique brands and categories from results
  const availableBrands = useMemo(() => {
    const brandsMap = new Map<string, { id: string; name: string; count: number }>();
    searchResults.forEach((p: any) => {
      if (p.marcaId && p.nameMarca) {
        const id = String(p.marcaId);
        if (!brandsMap.has(id)) {
          brandsMap.set(id, { id, name: p.nameMarca, count: 0 });
        }
        brandsMap.get(id)!.count++;
      }
    });
    return Array.from(brandsMap.values()).sort((a, b) => b.count - a.count);
  }, [searchResults]);

  const availableCategories = useMemo(() => {
    const catMap = new Map<string, { id: string; name: string; count: number }>();
    searchResults.forEach((p: any) => {
      if (p.categoryId && p.categoryName) {
        const id = String(p.categoryId);
        if (!catMap.has(id)) {
          catMap.set(id, { id, name: p.categoryName, count: 0 });
        }
        catMap.get(id)!.count++;
      }
    });
    return Array.from(catMap.values()).sort((a, b) => b.count - a.count);
  }, [searchResults]);

  // Apply frontend filters
  const filteredResults = useMemo(() => {
    let results = searchResults;

    if (selectedBrands.length > 0) {
      results = results.filter((p: any) => selectedBrands.includes(String(p.marcaId)));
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
  }, [searchResults, selectedBrands, selectedCategories, sortBy]);

  const recentSearches = useMemo(() => {
    const term = debouncedInput.trim().toLowerCase();
    return getSearchHistory().filter((item) => !term || item.toLowerCase().includes(term));
  }, [debouncedInput]);

  const handleNavigate = (term: string, singleProduct?: ProductI) => {
    if (term.trim()) addSearchHistory(term.trim());
    onClose();

    if (singleProduct) {
      onRouterLink(
        buildResultsUrl({
          idProduct: singleProduct.idProduct,
          name: singleProduct.name,
          categoryId: singleProduct.categoryId,
          single: true,
        }),
      );
    } else {
      onRouterLink(buildResultsUrl({ name: term }));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const term = inputValue.trim();
      if (!term) return;
      const exactMatch = searchResults.find(
        (item: ProductI) =>
          item.upc?.toLowerCase() === term.toLowerCase() ||
          item.sku?.toLowerCase() === term.toLowerCase(),
      );
      if (exactMatch) handleNavigate(term, exactMatch);
      else handleNavigate(term);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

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
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modalContainer} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.searchBox}>
            <Search size={20} color="#888" />
            <input
              ref={inputRef}
              className={styles.searchInput}
              placeholder="Buscar producto, marca o código..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            {inputValue && (
              <button
                className={styles.closeButton}
                onClick={() => {
                  setInputValue("");
                  inputRef.current?.focus();
                }}
              >
                <X size={18} />
              </button>
            )}
          </div>
          <button className={styles.closeButton} onClick={onClose} aria-label="Cerrar búsqueda">
            <X size={24} />
          </button>
        </div>

        {/* Content Area */}
        <div className={styles.content}>
          {debouncedInput.trim().length < 3 && recentSearches.length > 0 ? (
            <div className={styles.recentSearches}>
              <h4 className={styles.recentSearchesTitle}>Búsquedas recientes</h4>
              <div className={styles.recentSearchesList}>
                {recentSearches.map((term, idx) => (
                  <div key={idx} className={styles.recentSearchItem} onClick={() => handleNavigate(term)}>
                    <History size={16} />
                    <span>{term}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : debouncedInput.trim().length >= 3 ? (
            <>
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
                      <span className="the-spinner block mx-auto w-8 h-8 rounded-full border-4 border-[#bb3d4b] border-t-transparent animate-spin"></span>
                      <span>Buscando...</span>
                    </div>
                  ) : filteredResults.length > 0 ? (
                    <div className={styles.resultsGrid}>
                      {filteredResults.map((product: ProductI) => (
                        <div
                          key={product.idProduct}
                          className={styles.productCard}
                          onClick={() => handleNavigate(product.name, product)}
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
                    <div className={styles.loadingWrapper}>
                      <span>No se encontraron resultados.</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className={styles.loadingWrapper} style={{ width: "100%", textAlign: "center" }}>
              <span>Escribe al menos 3 caracteres para buscar...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdvancedSearchOverlay;
