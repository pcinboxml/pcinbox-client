import CatalogPageSkeleton from "../components/skeleton/CatalogPageSkeleton";

export default function Loading() {
  return (
    <div className="container mx-auto px-2 sm:px-4 pt-8 pb-20">
      <CatalogPageSkeleton variant="grid" />
    </div>
  );
}
