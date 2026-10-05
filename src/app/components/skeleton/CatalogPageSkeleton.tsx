"use client";

/** Skeleton de ficha / listados de catálogo. */
const CatalogPageSkeleton = () => {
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
