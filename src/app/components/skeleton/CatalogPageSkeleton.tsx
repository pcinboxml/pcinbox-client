"use client";

type CatalogPageSkeletonProps = {
  /** `detail` = ficha; `grid` = listado tipo PC Gamer / Workstation */
  variant?: "detail" | "grid";
};

/** Skeleton de ficha / listados de catálogo. */
const CatalogPageSkeleton = ({
  variant = "detail",
}: CatalogPageSkeletonProps) => {
  if (variant === "grid") {
    return (
      <section
        className="w-full py-2"
        aria-busy="true"
        aria-label="Cargando productos"
      >
        <div className="mb-6 h-7 w-56 max-w-full rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              className="flex flex-col gap-2 rounded-lg border border-[var(--app-border)] p-2"
            >
              <div className="aspect-square w-full rounded-md bg-[var(--checkout-skeleton-bg)] animate-pulse" />
              <div className="h-3 w-4/5 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
              <div className="h-3 w-2/5 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
              <div className="h-8 w-full rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
            </div>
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
        <div className="aspect-square max-h-[420px] rounded-lg bg-[var(--checkout-skeleton-bg)] animate-pulse" />
        <div className="flex flex-col gap-3">
          <div className="h-6 w-3/4 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
          <div className="h-4 w-1/2 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
          <div className="h-8 w-40 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
          <div className="h-10 w-full max-w-sm rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
          <div className="mt-4 h-24 w-full rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
        </div>
      </div>
    </section>
  );
};

export default CatalogPageSkeleton;
