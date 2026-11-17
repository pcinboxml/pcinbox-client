"use client";

import React, { useState, useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import AdvancedSearchOverlay from "../advancedSearchOverlay/AdvancedSearchOverlay";
import { usePathname, useSearchParams } from "next/navigation";
import { getSearchDraft, clearSearchDraft, addSearchHistory } from "@/app/utils/searchStorage";
import { clampSearchQuery, SEARCH_QUERY_MAX_LENGTH } from "@/app/utils/searchNormalization";
import useService from "@/app/services/useService";

interface SearchProductProps {
  setIsFocusedSearch: (focused: boolean) => void;
}

const SearchProductDesktop = ({ setIsFocusedSearch }: SearchProductProps) => {
  const { onRouterLink } = useService();
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fromUrl = pathname.startsWith("/result-search-category")
      ? searchParams.get("name") || ""
      : "";
    const draft = fromUrl || getSearchDraft();
    if (draft) {
      setInputValue(clampSearchQuery(draft));
    }
  }, [pathname, searchParams]);

  // Manejar click fuera del contenedor para cerrar el dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        closeSearch();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const openSearch = () => {
    setIsOverlayOpen(true);
    setIsFocusedSearch(true);
  };

  const closeSearch = () => {
    setIsOverlayOpen(false);
    setIsFocusedSearch(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInputValue("");
    clearSearchDraft();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (inputValue.trim()) {
        addSearchHistory(inputValue.trim());
        import("@/app/utils/preserveOrder").then(({ withPreservedOrder }) => {
          onRouterLink(withPreservedOrder(`/result-search-category?name=${encodeURIComponent(inputValue.trim())}&fresh=1`));
          closeSearch();
        });
      }
    } else if (e.key === "Escape") {
      closeSearch();
    }
  };

  return (
    <div ref={containerRef} className="flex w-full relative items-center" style={{ zIndex: 10001 }}>
      <div 
        className="global-search-field flex flex-1 relative items-center bg-[var(--app-input-bg)] border border-[var(--app-border-strong)] rounded px-3 cursor-text hover:border-[var(--app-text-subtle)] transition-colors focus-within:border-[var(--app-border-strong)] focus-within:outline-none focus-within:ring-0"
        style={{ height: "40px" }}
        onClick={openSearch}
      >
        <Search size={20} color="#888" className="mr-2 flex-shrink-0" />
        <input
          type="text"
          className="flex-1 bg-transparent border-none outline-none text-[15px] h-full w-full"
          placeholder="Buscar producto, marca o código..."
          maxLength={SEARCH_QUERY_MAX_LENGTH}
          value={inputValue}
          onChange={(e) => setInputValue(clampSearchQuery(e.target.value))}
          onFocus={openSearch}
          onKeyDown={handleKeyDown}
          style={{ paddingRight: "8px" }}
        />
        {inputValue && (
          <button 
            onClick={handleClear} 
            className="flex items-center justify-center text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200 ml-1 p-1 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-700 transition-colors flex-shrink-0"
          >
            <X size={18} />
          </button>
        )}
      </div>
      
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (inputValue.trim()) {
            addSearchHistory(inputValue.trim());
            import("@/app/utils/preserveOrder").then(({ withPreservedOrder }) => {
              onRouterLink(withPreservedOrder(`/result-search-category?name=${encodeURIComponent(inputValue.trim())}&fresh=1`));
              closeSearch();
            });
          }
        }}
        className="ml-2 px-4 py-2 bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] rounded transition-colors shadow-sm hover:bg-[var(--app-brand-hover)]"
        style={{ height: "40px", whiteSpace: "nowrap", display: "flex", alignItems: "center", justifyContent: "center" }}
      >
        Buscar
      </button>

      {isOverlayOpen && (
        <AdvancedSearchOverlay 
          inputValue={inputValue}
          setInputValue={setInputValue}
          onClose={closeSearch} 
        />
      )}
    </div>
  );
};

export default SearchProductDesktop;
