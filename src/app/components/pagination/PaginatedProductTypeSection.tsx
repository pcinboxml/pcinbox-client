"use client";

import Card from "../card/Card";
import ProductI from "@/app/interfaces/products/product.interface";
import PaginationSection from "./PaginationSection";
import { useProductSectionPaginationScroll } from "./usePaginationScroll";

type PaginatedProductTypeSectionProps = {
  tipo: string;
  label: string;
  anchorPrefix: string;
  products: ProductI[];
  page: number;
  totalPages: number;
  onPageChange: (event: React.ChangeEvent<unknown>, value: number) => void;
  sectionMarginBottom?: number;
  showLabel?: boolean;
  listClassName?: string;
};

export default function PaginatedProductTypeSection({
  tipo,
  label,
  anchorPrefix,
  products,
  page,
  totalPages,
  onPageChange,
  sectionMarginBottom = 60,
  showLabel = true,
  listClassName = "container-destacado",
}: PaginatedProductTypeSectionProps) {
  const sectionAnchorId = `${anchorPrefix}-${tipo}`;

  useProductSectionPaginationScroll(sectionAnchorId, page, products.length > 0);

  if (products.length === 0) return null;

  return (
    <section
      id={sectionAnchorId}
      className="mb-10 product-section-anchor"
      style={{ marginBottom: sectionMarginBottom }}
    >
      {showLabel && (
        <div className="head-container">
          <span>{label}</span>
        </div>
      )}

      <PaginationSection
        count={totalPages}
        page={page}
        onChange={onPageChange}
        anchorId={`${sectionAnchorId}-list`}
        listClassName={listClassName}
      >
        {products.map((product) => (
          <Card key={product.idProduct} product={product} />
        ))}
      </PaginationSection>
    </section>
  );
}
