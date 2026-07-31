import { Suspense } from "react";
import MarcaContent from "./MarcaContent";

const LoadingSpinner = () => {
  return <div style={{ height: "50vh", display: "flex", justifyContent: "center", alignItems: "center" }}>Cargando productos...</div>;
};

type Props = {
  params: Promise<{
    marcaName: string;
  }>;
};

export default async function MarcaPage({ params }: Props) {
  // `params.marcaName` is URL encoded, so decode it just in case
  const resolvedParams = await params;
  const marcaName = decodeURIComponent(resolvedParams.marcaName);

  return (
    <Suspense fallback={<LoadingSpinner />}>
      <MarcaContent marcaName={marcaName} />
    </Suspense>
  );
}
