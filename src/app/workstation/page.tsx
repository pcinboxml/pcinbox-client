"use client";

import { useState, useMemo } from "react";
import PaginatedProductTypeSection from "../components/pagination/PaginatedProductTypeSection";
import {
  readListViewSession,
  writeListViewSession,
} from "../components/pagination/listViewSession";
import useProducts from "../hooks/products";
import EmptyState from "../components/emptyState/EmptyState";
import CatalogPageSkeleton from "../components/skeleton/CatalogPageSkeleton";
import "../principal/principal.css";

const WORKSTATION_SESSION_KEY = "workstation-pages";

const WorkstationPage = () => {
  const { products, loading } = useProducts({ isPc: true });
  const [pages, setPages] = useState<Record<string, number>>(() => {
    const session = readListViewSession<{ filters: Record<string, number> }>(
      WORKSTATION_SESSION_KEY,
    );
    return session?.filters ?? {};
  });
  const itemsPerPage = 8;

  const handlePageChange =
    (tipo: string) => (_: React.ChangeEvent<unknown>, value: number) => {
      setPages((prev) => {
        const next = { ...prev, [tipo]: value };
        writeListViewSession(WORKSTATION_SESSION_KEY, { filters: next });
        return next;
      });
      // Scroll: PaginationSection (useScrollOnPaginationChange → ancla de sección).
    };

  const tipos = [{ tipo: "workStation", label: "PC Estación de trabajo" }];

  const productosPorTipo = useMemo(() => {
    return tipos.map(({ tipo, label }) => {
      const filtrados = products.filter((item) => {
        if (!item.caracteristicas) return false;

        try {
          const arr =
            typeof item.caracteristicas === "string"
              ? JSON.parse(item.caracteristicas)
              : item.caracteristicas;

          const tipoProp = arr.find((c: any) => c.prop === "tipo");
          return tipoProp?.value === tipo;
        } catch {
          return false;
        }
      });

      const page = pages[tipo] || 1;
      const totalPages = Math.ceil(filtrados.length / itemsPerPage);

      const start = (page - 1) * itemsPerPage;
      const end = start + itemsPerPage;

      const currentPageProducts = filtrados.slice(start, end);

      return {
        tipo,
        label,
        currentPageProducts,
        page,
        totalPages,
        totalCount: filtrados.length,
      };
    });
  }, [products, pages]);

  const hasAnyProducts = useMemo(() => {
    return productosPorTipo.some((p) => p.totalCount > 0);
  }, [productosPorTipo]);

  return (
    <div className="container mx-auto px-2 sm:px-4 pt-8 pb-20">
      <div className="w-full mb-6">
        <h1 className="text-3xl font-extrabold text-zinc-950 mt-4 border-b pb-2">
          Estaciones de Trabajo
        </h1>
      </div>

      <div className="w-full">
        {loading ? (
          <CatalogPageSkeleton variant="grid" />
        ) : (
          <>
            {productosPorTipo.map(
              ({ tipo, label, currentPageProducts, page, totalPages }) => (
                <PaginatedProductTypeSection
                  key={tipo}
                  tipo={tipo}
                  label={label}
                  anchorPrefix="workstation"
                  products={currentPageProducts}
                  page={page}
                  totalPages={totalPages}
                  onPageChange={handlePageChange(tipo)}
                />
              ),
            )}

            {!hasAnyProducts && (
              <EmptyState
                title="Sin workstations disponibles"
                description="No hay computadoras de trabajo disponibles en este momento."
                icon="products"
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default WorkstationPage;
