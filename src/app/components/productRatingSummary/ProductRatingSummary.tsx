"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Popover, Rating } from "@mui/material";
import { MdArrowDropDown, MdStar } from "react-icons/md";
import useService from "@/app/services/useService";
import { getProductReviewsPath } from "@/app/utils/productReviewsPath";
import styles from "./productRatingSummary.module.css";

type ReviewLike = { rating?: number | null };

type ProductRatingSummaryProps = {
  averageRating: number;
  reviews?: ReviewLike[] | null;
  productId: number | string;
  /** Tamaño del Rating de MUI */
  size?: "small" | "medium";
  showViewAllLink?: boolean;
  /** Vista grid: flecha + (N) en lugar de “N opiniones” */
  compact?: boolean;
};

const CLOSE_DELAY_MS = 280;

function buildBreakdown(reviews: ReviewLike[]) {
  const total = reviews.length;
  return [5, 4, 3, 2, 1].map((rating) => {
    const count = reviews.filter((r) => Number(r.rating) === rating).length;
    return {
      rating,
      count,
      percentage: total > 0 ? (count / total) * 100 : 0,
    };
  });
}

export default function ProductRatingSummary({
  averageRating,
  reviews,
  productId,
  size = "medium",
  showViewAllLink = true,
  compact = false,
}: ProductRatingSummaryProps) {
  const { onRouterLink } = useService();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinnedRef = useRef(false);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [pinned, setPinned] = useState(false);
  const open = Boolean(anchorEl);

  pinnedRef.current = pinned;

  const safeReviews = Array.isArray(reviews) ? reviews : [];
  const breakdown = useMemo(
    () => buildBreakdown(safeReviews),
    [safeReviews],
  );
  const opinionsCount = safeReviews.length;

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openPanel = (el: HTMLElement) => {
    clearCloseTimer();
    setAnchorEl(el);
  };

  const closePanel = () => {
    clearCloseTimer();
    pinnedRef.current = false;
    setPinned(false);
    setAnchorEl(null);
  };

  const scheduleClose = () => {
    if (pinnedRef.current) return;
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      pinnedRef.current = false;
      setPinned(false);
      setAnchorEl(null);
      closeTimerRef.current = null;
    }, CLOSE_DELAY_MS);
  };

  useEffect(() => () => clearCloseTimer(), []);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (paperRef.current?.contains(target)) return;
      closePanel();
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open]);

  const handleTriggerClick = (event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const el = event.currentTarget;
    if (open && pinnedRef.current) {
      closePanel();
      return;
    }
    pinnedRef.current = true;
    setPinned(true);
    openPanel(el);
  };

  const handleTriggerEnter = (event: React.MouseEvent<HTMLElement>) => {
    openPanel(event.currentTarget);
  };

  const handleTriggerLeave = () => {
    scheduleClose();
  };

  const handlePanelEnter = () => {
    clearCloseTimer();
  };

  const handlePanelLeave = () => {
    scheduleClose();
  };

  const handleClose = (
    _event?: unknown,
    reason?: "backdropClick" | "escapeKeyDown",
  ) => {
    if (reason === "backdropClick") return;
    closePanel();
  };

  const goToReviews = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    closePanel();
    onRouterLink(getProductReviewsPath(productId));
  };

  const ratingSize = compact ? "small" : size;

  return (
    <div className={`${styles.root} ${compact ? styles.rootCompact : ""}`}>
      <Rating
        name={`product-rating-${productId}`}
        max={5}
        readOnly
        value={Number(averageRating) || 0}
        size={ratingSize}
        precision={0.5}
        sx={{ color: "var(--app-brand)" }}
      />

      <button
        ref={triggerRef}
        type="button"
        className={`${styles.trigger} ${compact ? styles.triggerCompact : ""} ${open ? styles.triggerOpen : ""}`}
        aria-label="Ver desglose de opiniones"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={handleTriggerClick}
        onMouseEnter={handleTriggerEnter}
        onMouseLeave={handleTriggerLeave}
      >
        <MdArrowDropDown size={compact ? 12 : 14} color="#4b5563" />
      </button>

      <button
        type="button"
        className={`${styles.opinionsLink} ${compact ? styles.opinionsLinkCompact : ""}`}
        onClick={goToReviews}
      >
        {compact
          ? `(${opinionsCount.toLocaleString()})`
          : `${opinionsCount.toLocaleString()} opiniones`}
      </button>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        disableScrollLock
        disableRestoreFocus
        marginThreshold={12}
        slotProps={{
          root: {
            sx: { pointerEvents: "none" },
          },
          backdrop: {
            invisible: true,
            sx: { pointerEvents: "none" },
          },
          paper: {
            className: styles.paper,
            elevation: 8,
            ref: paperRef,
            onMouseEnter: handlePanelEnter,
            onMouseLeave: handlePanelLeave,
            sx: {
              pointerEvents: "auto",
              marginTop: "4px",
            },
          },
        }}
      >
        <div
          className={styles.panel}
          role="dialog"
          aria-label="Desglose de opiniones"
        >
          <div className={styles.panelHeader}>
            <Rating
              value={Number(averageRating) || 0}
              readOnly
              size="medium"
              precision={0.5}
              sx={{ color: "var(--app-brand)" }}
            />
            <span className={styles.panelOpinions}>
              {opinionsCount.toLocaleString()} Opiniones
            </span>
          </div>
          <p className={styles.panelAverage}>
            {(Number(averageRating) || 0).toFixed(1)} estrellas
          </p>

          <div className={styles.bars}>
            {breakdown.map((row) => (
              <div key={row.rating} className={styles.barRow}>
                <div className={styles.barTrack}>
                  <div
                    className={styles.barFill}
                    style={{ width: `${row.percentage}%` }}
                  />
                </div>
                <span className={styles.barRating}>{row.rating}</span>
                <MdStar color="#ccc" size={18} />
                <span className={styles.barCount}>({row.count})</span>
              </div>
            ))}
          </div>

          {showViewAllLink ? (
            <button
              type="button"
              className={styles.viewAll}
              onClick={goToReviews}
            >
              Ver todas las ({opinionsCount.toLocaleString()}) opiniones
            </button>
          ) : null}
        </div>
      </Popover>
    </div>
  );
}
