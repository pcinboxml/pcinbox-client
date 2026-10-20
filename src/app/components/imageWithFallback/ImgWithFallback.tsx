"use client";

import { ImgHTMLAttributes, useLayoutEffect, useState, useRef } from "react";
import "./imageWithFallback.css";
import useClearImageLoading from "./useClearImageLoading";

interface ImgWithFallbackProps extends ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

const ImgWithFallback = ({
  src,
  fallbackSrc = "/imagen-no-encontrada.png",
  className = "",
  style,
  onLoad,
  onError,
  ...rest
}: ImgWithFallbackProps) => {
  const [imgSrc, setImgSrc] = useState(src);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    setImgSrc(src);
    setHasError(false);
  }, [src]);

  useClearImageLoading(imgRef, imgSrc, setIsLoading);

  return (
    <div 
      className={`image-fallback-wrapper ${className}`} 
      style={{ ...style }}
    >
      {isLoading && (
        <div className="image-spinner" />
      )}
      <img
        {...rest}
        ref={imgRef}
        src={imgSrc}
        className={className}
        style={{ 
          ...style, 
          opacity: isLoading ? 0 : 1, 
          transition: 'opacity 0.3s ease',
          margin: 0, 
        }}
        onLoad={(e) => {
          setIsLoading(false);
          if (onLoad) onLoad(e);
        }}
        onError={(e) => {
          if (!hasError) {
            setIsLoading(false);
            setImgSrc(fallbackSrc);
            setHasError(true);
            if (onError) onError(e);
          }
        }}
      />
    </div>
  );
};

export default ImgWithFallback;
