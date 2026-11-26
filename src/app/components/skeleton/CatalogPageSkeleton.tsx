"use client";

type CatalogPageSkeletonProps = {
  /** `detail` = ficha; `grid` = listado tipo PC Gamer; `category` = filtros + productos */
  variant?: "detail" | "grid" | "category";
};

const pulse = "rounded bg-[var(--checkout-skeleton-bg)] animate-pulse";

function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] p-2">
      <div className={`aspect-square w-full rounded-md ${pulse}`} />
      <div className={`h-3 w-4/5 ${pulse}`} />
      <div className={`h-3 w-2/5 ${pulse}`} />
      <div className={`h-8 w-full ${pulse}`} />
    </div>
  );
}

/** Skeleton de ficha / listados de catálogo. */
const CatalogPageSkeleton = ({
  variant = "detail",
}: CatalogPageSkeletonProps) => {
  if (variant === "category") {
    return (
      <section
        className="w-full px-2 py-3 sm:px-3"
        aria-busy="true"
        aria-label="Cargando categoría"
      >
        <div className={`mb-4 h-28 w-full max-w-5xl rounded-xl sm:h-36 ${pulse}`} />
        <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside
            className="hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 lg:block"
            aria-hidden
          >
            <div className={`mb-4 h-4 w-24 ${pulse}`} />
            <div className="mb-6 flex flex-col gap-3">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className={`h-4 w-full ${pulse}`} />
              ))}
            </div>
            <div className={`mb-4 h-4 w-28 ${pulse}`} />
            <div className="flex flex-col gap-3">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className={`h-4 w-[85%] ${pulse}`} />
              ))}
            </div>
          </aside>
          <div className="min-w-0">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className={`h-5 w-40 max-w-[50%] ${pulse}`} />
              <div className={`h-9 w-28 ${pulse}`} />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (variant === "grid") {
    return (
      <section
        className="w-full py-2"
        aria-busy="true"
        aria-label="Cargando productos"
      >
        <div className={`mb-6 h-7 w-56 max-w-full ${pulse}`} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      className="mx-auto my-6 w-[90%] max-w-7xl"
      aria-busy="true"
      aria-label="Cargando"
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className={`aspect-square max-h-[420px] rounded-lg ${pulse}`} />
        <div className="flex flex-col gap-3">
          <div className={`h-6 w-3/4 ${pulse}`} />
          <div className={`h-4 w-1/2 ${pulse}`} />
          <div className={`h-8 w-40 ${pulse}`} />
          <div className={`h-10 w-full max-w-sm ${pulse}`} />
          <div className={`mt-4 h-24 w-full ${pulse}`} />
        </div>
      </div>
    </section>
  );
};

export default CatalogPageSkeleton;
