"use client";

import React, { useState, useEffect, useCallback } from "react";
import { FaStar, FaRegStar, FaSearch } from "react-icons/fa";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import EmptyState from "@/app/components/emptyState/EmptyState";
import useProveedores from "@/app/services/proveedores/useProveedores";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { getAuthToken, getAuthUserId } from "@/app/utils/authStorage";
import { useScrollOnPaginationChange } from "@/app/components/pagination/useScrollOnPaginationChange";
import { clampSearchQuery, SEARCH_QUERY_MAX_LENGTH } from "@/app/utils/searchNormalization";
import "./ProductReviews.css";

interface ReviewI {
  idReview: string;
  productId: string;
  rating: number;
  title: string;
  description: string;
  date: any;
  reviewerName: string;
}

interface ProductReviewsProps {
  reviews?: ReviewI[];
  productId?: string | number;
  productName?: string;
  productImage?: string;
  averageRating?: number;
  starPercentages?: {
    id: number;
    rating: number;
    count: number;
    percentage: number;
  }[];
}

export default function ProductReviews({ 
  productId,
  productName = "Producto",
  productImage = "",
  averageRating = 0,
  starPercentages = []
}: ProductReviewsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { requestGetProveedor } = useProveedores();
  const { onRouterLink } = useService();

  const [reviews, setReviews] = useState<ReviewI[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);

  // Sync state with URL
  const search = searchParams.get("reviewSearch") || "";
  const page = parseInt(searchParams.get("reviewPage") || "1");
  const sort = searchParams.get("reviewSort") || "1";

  useScrollOnPaginationChange(page, { anchorId: "opiniones" });

  // local state for input before submitting
  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    setSearchInput(clampSearchQuery(search));
  }, [search]);

  const updateUrl = useCallback((updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }, [searchParams, pathname, router]);

  const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    updateUrl({ reviewSort: e.target.value, reviewPage: "1" });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateUrl({ reviewSearch: searchInput, reviewPage: "1" });
  };

  useEffect(() => {
    if (!productId) return;
    
    let isMounted = true;
    const fetchReviews = async () => {
      setLoading(true);
      try {
        const res = await requestGetProveedor(`/getProductReviews/${productId}?page=${page}&limit=10&sort=${sort}&search=${encodeURIComponent(search)}`);
        if (isMounted && res.data?.data) {
          setReviews(res.data.data.reviews || []);
          setTotalPages(res.data.data.pagination?.totalPages || 1);
          setTotalItems(res.data.data.pagination?.total || 0);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    
    fetchReviews();
    return () => { isMounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, page, sort, search]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== "#opiniones") return;

    let cancelled = false;
    const tryScroll = () => {
      if (cancelled) return;
      const el = document.getElementById("opiniones");
      if (!el) return;
      void import("@/app/utils/scrollUtils").then(({ scrollAppToElement }) => {
        if (!cancelled) {
          scrollAppToElement(el, {
            behavior: "smooth",
            offsetPx: 12,
            force: true,
          });
        }
      });
    };

    const t1 = window.setTimeout(tryScroll, 120);
    const t2 = window.setTimeout(tryScroll, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [productId, loading]);

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }).map((_, i) => (
      i < rating ? <FaStar key={i} color="var(--app-brand)" /> : <FaRegStar key={i} color="var(--app-brand)" opacity={0.4} />
    ));
  };

  const formatDate = (dateValue: any) => {
    try {
      if (!dateValue) return "Fecha desconocida";
      const date = new Date(dateValue);
      return date.toLocaleDateString("es-MX", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return "Fecha desconocida";
    }
  };

  const { setDataModal } = useTheContext();

  const handleWriteReview = () => {
    if (!productId) return;
    
    const token = getAuthToken() || getAuthUserId();
    if (!token) {
      setDataModal({
        isOpen: true,
        title: "Atención",
        message:
          "Debes iniciar sesión para poder dejar tu opinión.",
        type: "info",
        onClose: () => {
          setDataModal((prev: any) => ({ ...prev, isOpen: false }));
        },
        onConfirm: () => {
          setDataModal((prev: any) => ({ ...prev, isOpen: false }));
        },
      });
      return;
    }

    const url = `/write-review?idProduct=${productId}&image_url=${encodeURIComponent(
      productImage
    )}&description=${encodeURIComponent(productName)}`;
    onRouterLink(url);
  };

  if (!loading && reviews.length === 0 && search === "") {
    return (
      <div id="opiniones" className="pr-container">
        <div className="pr-header" style={{ marginBottom: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
            <h4 className="pr-title">Opiniones de clientes</h4>
          </div>
        </div>
        
        <div className="pr-empty-modern">
          <div className="pr-empty-icon">
            <FaRegStar size={54} color="var(--app-brand)" opacity={0.9} />
          </div>
          <h3 className="pr-empty-title">¡Sé el primero en opinar!</h3>
          <p className="pr-empty-subtitle">Aún no hay reseñas para este producto. Comparte tu experiencia para ayudar a otros clientes.</p>
          <button className="pr-write-btn-large" onClick={handleWriteReview}>
            Escribir una opinión
          </button>
        </div>
      </div>
    );
  }

  return (
    <div id="opiniones" className="pr-container">
      <div className="pr-header" style={{ alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
            <h4 className="pr-title">Opiniones de clientes</h4>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <span style={{ fontSize: "1.2rem", fontWeight: "bold" }}>{averageRating}</span>
              <div className="pr-stars">{renderStars(Math.round(Number(averageRating)))}</div>
            </div>
          </div>
          
          {/* Star Breakdown */}
          {starPercentages && starPercentages.length > 0 && (
            <div className="pr-breakdown">
              {starPercentages.map((sp) => (
                <div key={sp.id} className="pr-breakdown-row">
                  <span className="pr-breakdown-label">{sp.rating} <FaStar size={12} style={{ color: "#ffc107", marginLeft: 2 }} /></span>
                  <div className="pr-breakdown-bar-bg">
                    <div className="pr-breakdown-bar-fill" style={{ width: `${sp.percentage}%` }}></div>
                  </div>
                  <span className="pr-breakdown-count">{sp.percentage}% ({sp.count})</span>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <div className="pr-filter" style={{ marginTop: "0.5rem" }}>
          <button className="pr-write-btn" onClick={handleWriteReview} style={{ marginRight: "1rem" }}>
            Escribir una opinión
          </button>
        </div>
      </div>

      <div className="pr-controls">
        <form onSubmit={handleSearchSubmit} className="pr-search-form">
          <FaSearch className="pr-search-icon" />
          <input 
            type="text" 
            placeholder="Buscar opiniones..." 
            maxLength={SEARCH_QUERY_MAX_LENGTH}
            value={searchInput}
            onChange={(e) => setSearchInput(clampSearchQuery(e.target.value))}
            className="pr-search-input"
            aria-label="Buscar opiniones"
          />
          {(searchInput || search) ? (
            <button
              type="button"
              className="pr-search-clear"
              aria-label="Limpiar búsqueda de opiniones"
              onClick={() => {
                setSearchInput("");
                updateUrl({ reviewSearch: "", reviewPage: "1" });
              }}
            >
              ×
            </button>
          ) : null}
        </form>

        <div className="pr-sort-control">
          <label htmlFor="review-filter">Ordenar:</label>
          <select 
            id="review-filter" 
            className="pr-select" 
            value={sort} 
            onChange={handleFilterChange}
          >
            <option value="1">Más recientes</option>
            <option value="2">Más antiguas</option>
            <option value="3">Mayor calificación</option>
            <option value="4">Menor calificación</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="pr-loading">Cargando opiniones...</div>
      ) : reviews.length === 0 ? (
        <EmptyState
          title="Sin opiniones"
          description="No se encontraron opiniones que coincidan con tu búsqueda."
          icon="search"
          compact
        />
      ) : (
        <div className="pr-table-wrapper">
          <table className="pr-table">
            <thead>
              <tr>
                <th>Calificación</th>
                <th>Opinión</th>
                <th>Autor</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((review) => (
                <tr key={review.idReview}>
                  <td data-label="Calificación">
                    <div className="pr-stars">{renderStars(review.rating)}</div>
                  </td>
                  <td data-label="Opinión">
                    <h5 className="pr-review-title">{review.title}</h5>
                    <p className="pr-review-desc">{review.description}</p>
                  </td>
                  <td data-label="Autor">{review.reviewerName || "Anónimo"}</td>
                  <td data-label="Fecha">{formatDate(review.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && (
        <div className="pr-pagination">
          <button 
            className="pr-page-btn" 
            onClick={() => updateUrl({ reviewPage: String(Math.max(page - 1, 1)) })}
            disabled={page === 1}
          >
            Anterior
          </button>
          
          <span className="pr-page-info">
            Página 
            <select 
              className="pr-page-select"
              value={page}
              onChange={(e) => updateUrl({ reviewPage: e.target.value })}
            >
              {Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1).map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            de {Math.max(1, totalPages)}
          </span>
          
          <button 
            className="pr-page-btn" 
            onClick={() => updateUrl({ reviewPage: String(Math.min(page + 1, totalPages)) })}
            disabled={page === Math.max(1, totalPages)}
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
