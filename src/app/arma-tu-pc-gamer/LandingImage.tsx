"use client";

import { useLayoutEffect, useRef, useState } from "react";

type LandingImageProps = {
  src: string | null;
  alt: string;
  aspect: string;
  className?: string;
};

export default function LandingImage({ src, alt, aspect, className = "" }: LandingImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    setReady(false);
    const img = imgRef.current;
    if (!img) return;
    if (img.complete && img.naturalWidth > 0) setReady(true);
  }, [src]);

  return (
    <span
      className={`arma-tu-pc-shot${ready ? " is-ready" : ""} ${className}`.trim()}
      style={{ aspectRatio: aspect }}
      aria-busy={ready ? undefined : true}
    >
      {ready ? null : <span className="arma-tu-pc-shot-spinner" role="status" aria-label="Cargando imagen" />}
      {src ? (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          onLoad={() => setReady(true)}
          onError={() => setReady(true)}
        />
      ) : null}
    </span>
  );
}
