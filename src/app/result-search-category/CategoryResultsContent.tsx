"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import CatalogPageSkeleton from "../components/skeleton/CatalogPageSkeleton";
import SearchCategoryContent from "./SearchCategoryContent";
import SoftwareCategoryContent from "./SoftwareCategoryContent";

export default function CategoryResultsContent() {
  const [isHydrated, setIsHydrated] = useState(false);
  const searchParams = useSearchParams();
  const { dataCategories } = useTheContext();
  const categoryId = Number(searchParams.get("categoryId"));
  const clickedProductId = searchParams.get("idProduct");
  const singlePick = searchParams.get("single") === "1" && Boolean(clickedProductId);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  if (!isHydrated || (categoryId > 0 && dataCategories.length === 0)) {
    return <CatalogPageSkeleton variant="category" />;
  }

  const softwareCategory = dataCategories.find(
    (category: { idCategorie: number; name: string }) =>
      Number(category.idCategorie) === categoryId &&
      category.name?.trim().toUpperCase() === "SOFTWARE",
  );

  // El catálogo de licencias no lee idProduct/single: un clic del buscador
  // en un producto de Software no mostraría ese producto. El menú de la
  // categoría (sin single) sigue en SoftwareCategoryContent.
  return softwareCategory && !singlePick ? (
    <SoftwareCategoryContent />
  ) : (
    <SearchCategoryContent />
  );
}
