"use client";

import Image, { ImageProps } from "next/image";
import { useLayoutEffect, useState, useRef } from "react";
import "./imageWithFallback.css";
import useClearImageLoading from "./useClearImageLoading";

interface ImageWithFallbackProps extends ImageProps {
  fallbackSrc?: string;
}

const ImageWithFallback = ({
  src,
  fallbackSrc = "/imagen-no-encontrada.png",
  className = "",
  style,
  onLoad,
  onError,
  ...rest
}: ImageWithFallbackProps) => {
  const [imgSrc, setImgSrc] = useState(src);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    setImgSrc(src);
    setHasError(false);
  }, [src]);

  useClearImageLoading(imgRef, imgSrc, setIsLoading);

  const isFill = rest.fill || (!rest.width && !rest.height);
  const imageProps = { ...rest };
  if (isFill) {
    delete imageProps.width;
    delete imageProps.height;
    imageProps.fill = true;
  } else {
    imageProps.width = rest.width || rest.height || 800;
    imageProps.height = rest.height || rest.width || 800;
  }

  return (
    <div 
      className={`image-fallback-wrapper ${className}`} 
      style={{ ...style }}
    >
      {isLoading && (
        <div className="image-spinner" />
      )}
      <Image
        {...imageProps}
        ref={imgRef}
        src={imgSrc}
        className={className}
        style={{ 
          ...style, 
          opacity: isLoading ? 0 : 1, 
          transition: 'opacity 0.3s ease',
          margin: 0,
          ...(isFill ? { objectFit: 'contain' } : {})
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

export default ImageWithFallback;
