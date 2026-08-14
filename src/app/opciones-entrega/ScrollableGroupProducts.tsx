"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import style from "./opciones-entrega.module.css";

type GroupProduct = {
  idProduct?: string | number;
  storeId?: string | number;
  name?: string;
  description?: string;
  quantity?: number;
  imageUrl?: string[] | string | null;
  image_url?: string[] | string | null;
  imageUrls?: string[] | string | null;
};

type ScrollableGroupProductsProps = {
  products: GroupProduct[];
};

const truncateLabel = (product: GroupProduct) => {
  const label = `${product?.name ?? ""} ${product?.description ?? ""}`.trim();
  if (label.length > 80) return `${label.slice(0, 80)}...`;
  return label;
};

const resolveFirstImage = (product: GroupProduct): string => {
  const raw =
    product?.imageUrl ?? product?.image_url ?? product?.imageUrls ?? null;
  if (Array.isArray(raw)) {
    const first = raw.find(
      (item) => typeof item === "string" && item.trim().length > 0,
    );
    if (typeof first === "string") return first;
  }
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  return "/imagen-no-encontrada.png";
};

const ScrollableGroupProducts = ({ products }: ScrollableGroupProductsProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  const updateOverflow = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    setCanScrollUp(scrollTop > 2);
    setCanScrollDown(scrollTop + clientHeight < scrollHeight - 2);
  }, []);

  useEffect(() => {
    updateOverflow();
    const el = listRef.current;
    if (!el) return;

    const resizeObserver = new ResizeObserver(() => updateOverflow());
    resizeObserver.observe(el);
    window.addEventListener("resize", updateOverflow);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateOverflow);
    };
  }, [products, updateOverflow]);

  const isScrollable = canScrollUp || canScrollDown;

  return (
    <div className={style.productScrollShell}>
      <div className={style.productScrollMeta}>
        <span>
          {products.length}{" "}
          {products.length === 1 ? "producto" : "productos"}
        </span>
        {isScrollable ? (
          <span className={style.productScrollMetaHint}>
            Desliza para ver más
          </span>
        ) : null}
      </div>

      <div className={style.productScrollViewport}>
        {canScrollUp ? (
          <div className={style.productScrollFadeTop} aria-hidden />
        ) : null}

        <div
          ref={listRef}
          className={style.productScrollList}
          onScroll={updateOverflow}
        >
          {products.map((product) => (
            <div
              key={`${product?.idProduct}-${product?.storeId}`}
              className={style.productScrollItem}
            >
              <p className={style.productScrollName}>{truncateLabel(product)}</p>
              <div className={style.productScrollAside}>
                <div className={style.productScrollThumb}>
                  <ImgWithFallback
                    src={resolveFirstImage(product)}
                    alt=""
                    className={style.productScrollImg}
                    loading="lazy"
                  />
                </div>
                <span className={style.productScrollQty}>
                  x{product?.quantity}
                </span>
              </div>
            </div>
          ))}
        </div>

        {canScrollDown ? (
          <>
            <div className={style.productScrollFadeBottom} aria-hidden />
            <div className={style.productScrollChevron} aria-hidden>
              <ChevronDown size={16} strokeWidth={2.25} />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default ScrollableGroupProducts;
