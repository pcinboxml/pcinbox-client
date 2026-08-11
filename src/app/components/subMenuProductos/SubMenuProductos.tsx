"use client";
import { useEffect, useMemo, useState } from "react";
import { useTheContext } from "@/app/services/globalContext";
import style from "./submenuproducts.module.css";
import { usePathname } from "next/navigation";
import { withPreservedOrder } from "@/app/utils/preserveOrder";

const EXCLUDED_CATEGORIES = new Set([
  "MOTHERBOARDS",
  "MINI PCS Y PORTATILES",
  "REFACCIONES",
  "MONITORES",
]);

const SubMenuProductos = ({
  forceVisible,
  styles,
}: {
  styles?: any;
  forceVisible: boolean;
}) => {
  const { showProductsMenu, dataCategories } = useTheContext();
  const pathname = usePathname();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const categories = useMemo(() => {
    if (!isMounted || !dataCategories?.length) return [];

    return dataCategories
      .filter(
        (categoria) =>
          categoria.name &&
          categoria.name !== "" &&
          !EXCLUDED_CATEGORIES.has(categoria.name),
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
      );
  }, [isMounted, dataCategories]);

  const isVisible = forceVisible || showProductsMenu;

  return (
    <div
      className={`container-list-products absolute bg-[#808080] shadow ${
        isVisible ? "block" : "hidden"
      }`}
      style={{
        zIndex: 999,
        paddingLeft: "0px", // Asegura visibilidad
        ...styles,
      }}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "row",
          flexWrap: "nowrap",
        }}
      >
        <div
          className={`${style.menu1} ${forceVisible ? "w-full" : "w-[180px]"}`}
          style={{
            padding: forceVisible ? "10px" : "2px",
            maxHeight: forceVisible
              ? "none"
              : "min(550px, calc(100vh - 160px))",
            overflowY: forceVisible ? "visible" : "auto",
            overflowX: "hidden",
            // Permitir encadenar el wheel al #scroll-container cuando el menú
            // no puede (o ya no puede) desplazarse internamente.
            overscrollBehavior: "auto",
            touchAction: "pan-y",
          }}
        >
          <ul>
            {categories.length === 0 ? (
              <div className="flex flex-col gap-3 p-2 w-full mt-2">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div 
                    key={i} 
                    className="h-3 w-[120px] bg-gray-300 animate-pulse rounded opacity-50"
                  ></div>
                ))}
              </div>
            ) : (
              categories.map((categoria) => (
                <li
                  key={categoria.idCategorie}
                  className="flex justify-items-start"
                >
                  <a
                    href={withPreservedOrder(`/result-search-category?categoryId=${categoria.idCategorie}`)}
                    style={{
                      wordBreak: "break-word",
                      overflowWrap: "break-word",
                      whiteSpace: "normal",
                      display: "inline-block",
                      maxWidth: "150px",
                      textAlign: "start",
                      color: "white",
                      fontSize: "12px",
                      fontWeight: "500",
                    }}
                  >
                    {categoria.name}
                  </a>
                </li>
              ))
            )}
          </ul>
        </div>
        {/* {subMenus && subMenus.map((mSubMenu) => mSubMenu.content)} */}
      </div>
    </div>
  );
};

export default SubMenuProductos;
