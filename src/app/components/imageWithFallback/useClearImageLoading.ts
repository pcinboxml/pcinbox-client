"use client";

import { RefObject, useLayoutEffect } from "react";

/**
 * Apaga el spinner cuando la imagen ya está en caché o cuando el padre
 * deja de estar oculto (p. ej. el dropdown con display:none).
 */
export default function useClearImageLoading(
  imgRef: RefObject<HTMLImageElement | null>,
  imgSrc: unknown,
  setIsLoading: (loading: boolean) => void,
) {
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (!img || typeof img.addEventListener !== "function") return;

    const markReady = () => {
      if (img.naturalWidth > 0) setIsLoading(false);
    };
    const markFailed = () => setIsLoading(false);

    if (img.complete && img.naturalWidth > 0) {
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    img.addEventListener("load", markReady);
    img.addEventListener("error", markFailed);

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      if (img.complete && img.naturalWidth > 0) setIsLoading(false);
    });
    observer.observe(img);

    return () => {
      img.removeEventListener("load", markReady);
      img.removeEventListener("error", markFailed);
      observer.disconnect();
    };
  }, [imgRef, imgSrc, setIsLoading]);
}
