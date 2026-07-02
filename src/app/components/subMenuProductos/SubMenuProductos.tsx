"use client";
import { useTheContext } from "@/app/services/globalContext";
import { usePathname } from "next/navigation";
import style from "./submenuproducts.module.css";

const SubMenuProductos = ({
  forceVisible,
  styles,
}: {
  styles?: any;
  forceVisible: boolean;
}) => {
  const { showProductsMenu, dataCategories } = useTheContext();
  const pathname = usePathname();

  // const [subMenus, setSubMenus] = useState<{ content: any }[]>([]);

  const isVisible =
    forceVisible || pathname === "/principal" || showProductsMenu;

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
          className={`${style.menu1} h-[100%] max-h-[550px] ${forceVisible ? "w-full" : "w-[180px]"}  overflow-y-auto overflow-x-hidden`}
          style={{
            padding: forceVisible ? "10px" : "2px",
          }}
        >
          <ul>
            {dataCategories && dataCategories.length > 0
              ? dataCategories
                  .filter(
                    (categoriaFilter) =>
                      categoriaFilter.name != "" &&
                      categoriaFilter.name != null &&
                      categoriaFilter.name != "MOTHERBOARDS" &&
                      categoriaFilter.name != "MINI PCS Y PORTATILES" &&
                      categoriaFilter.name != "REFACCIONES" &&
                      categoriaFilter?.name != "MONITORES",
                  )
                  .sort((a, b) =>
                    a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
                  )
                  .map((categoria) => {
                    return (
                      <li key={categoria.idCategorie} className={style.categoryItem}>
                        <a
                          href={`/result-search-category?categoryId=${categoria.idCategorie}`}
                          className={style.categoryLink}
                        >
                          {categoria.name}
                        </a>
                      </li>
                    );
                    //   }
                  })
              : null}
          </ul>
        </div>
        {/* {subMenus && subMenus.map((mSubMenu) => mSubMenu.content)} */}
      </div>
    </div>
  );
};

export default SubMenuProductos;
