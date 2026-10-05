"use client";

import TimelineComponent from "../timeline/TimelineComponent";

type Props = {
  activeStep?: number;
};

const CheckoutFlowSkeleton = ({ activeStep = 0 }: Props) => {
  return (
    <section aria-busy="true" aria-label="Cargando checkout">
      <TimelineComponent activeStep={activeStep} />
      <div className="container-tabla w-[90%] mx-auto my-3">
        <div
          className="header-container-tabla w-full bg-[#666666] rounded-t-lg"
          style={{ height: 54 }}
        />
        <div className="bg-white dark:bg-zinc-900 border border-[var(--app-border)] rounded-b-lg p-4 flex flex-col gap-4">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-3">
              <div className="h-14 w-14 shrink-0 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-3 w-3/4 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
              </div>
              <div className="h-3 w-16 rounded bg-[var(--checkout-skeleton-bg)] animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CheckoutFlowSkeleton;
