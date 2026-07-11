"use client";

import { ImgHTMLAttributes, useEffect, useState, useRef } from "react";
import "./imageWithFallback.css";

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
  const [imgSrc, setImgSrc] = useState<string | undefined>(src);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setImgSrc(src);
    setIsLoading(true);
    setHasError(false);
    
    if (imgRef.current && imgRef.current.complete) {
      setIsLoading(false);
    }
  }, [src]);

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
