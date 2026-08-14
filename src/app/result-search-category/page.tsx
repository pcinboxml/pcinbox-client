import { Suspense } from "react";
import CategoryResultsContent from "./CategoryResultsContent";

const LoadingSpinner = () => {
  return <div>Cargando resultados...</div>;
};

const ResultSearchCategoryPage = () => {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <CategoryResultsContent />
    </Suspense>
  );
};

export default ResultSearchCategoryPage;
