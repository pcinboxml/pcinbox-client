"use client";

import { MdAutorenew } from "react-icons/md";

type Props = {
  loading: boolean;
  children: React.ReactNode;
  /** Tamaño del icono spinner. */
  spinnerSize?: number;
  className?: string;
};

/**
 * Mantiene el ancho/alto del label del botón mientras hay loading:
 * el texto sigue ocupando espacio (invisible) y el spinner se centra encima.
 */
export default function LoadingButtonContent({
  loading,
  children,
  spinnerSize = 18,
  className = "",
}: Props) {
  return (
    <span
      className={`relative inline-flex w-full items-center justify-center align-middle ${className}`.trim()}
    >
      <span
        className={loading ? "invisible" : undefined}
        aria-hidden={loading || undefined}
      >
        {children}
      </span>
      {loading ? (
        <span
          className="absolute inset-0 flex items-center justify-center"
          aria-hidden
        >
          <MdAutorenew
            size={spinnerSize}
            className="the-spinner loading-btn-spinner"
          />
        </span>
      ) : null}
    </span>
  );
}
