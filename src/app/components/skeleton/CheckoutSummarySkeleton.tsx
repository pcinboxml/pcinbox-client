"use client";

import ContentLoader from "react-content-loader";

type Props = {
  compact?: boolean;
};

const CheckoutSummarySkeleton = ({ compact = false }: Props) => {
  const height = compact ? 120 : 220;

  return (
    <div
      className="checkout-skeleton"
      aria-busy="true"
      aria-label="Calculando cotización"
    >
      <ContentLoader
        speed={1.2}
        width="100%"
        height={height}
        viewBox={`0 0 800 ${height}`}
        backgroundColor="var(--checkout-skeleton-bg, #ececec)"
        foregroundColor="var(--checkout-skeleton-fg, #f5f5f5)"
        uniqueKey="checkout-summary-skeleton"
      >
        <rect x="0" y="8" rx="6" ry="6" width="55%" height="18" />
        <rect x="0" y="40" rx="4" ry="4" width="100%" height="14" />
        <rect x="0" y="62" rx="4" ry="4" width="92%" height="14" />
        <rect x="0" y="84" rx="4" ry="4" width="78%" height="14" />
        {!compact ? (
          <>
            <rect x="520" y="130" rx="4" ry="4" width="120" height="14" />
            <rect x="660" y="130" rx="4" ry="4" width="140" height="14" />
            <rect x="520" y="158" rx="4" ry="4" width="120" height="14" />
            <rect x="660" y="158" rx="4" ry="4" width="140" height="14" />
            <rect x="520" y="190" rx="6" ry="6" width="280" height="22" />
          </>
        ) : null}
      </ContentLoader>
    </div>
  );
};

export default CheckoutSummarySkeleton;
