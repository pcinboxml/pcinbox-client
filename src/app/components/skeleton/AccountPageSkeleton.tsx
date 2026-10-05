"use client";

/** Skeleton de páginas de cuenta (perfil, historial, reservas, etc.). */
const AccountPageSkeleton = () => {
  return (
    <section
      className="mx-auto my-4 flex w-[90%] max-w-7xl gap-4"
      aria-busy="true"
      aria-label="Cargando"
    >
      <div className="hidden w-[260px] shrink-0 md:flex flex-col gap-3 rounded border border-[var(--app-border)] p-3">
        <div className="h-5 w-32 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
        {[0, 1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="h-4 w-full rounded bg-[var(--checkout-skeleton-bg)] animate-pulse"
          />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="h-7 w-48 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
        <div className="h-4 w-72 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="flex gap-3 rounded-lg border border-[var(--app-border)] p-4"
          >
            <div className="h-16 w-16 shrink-0 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-3 w-3/4 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
              <div className="h-3 w-1/3 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default AccountPageSkeleton;
