"use client";

import { useMemo, useRef, useState } from "react";
import useService from "../services/useService";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "../services/globalContext";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import useAddToCart from "../hooks/useAddToCart";
import {
  openBranchSelectorModal,
} from "../utils/branchSelectorModal";
import { getCategoryBannersForUi } from "@/app/lib/categoryBanners";
import { bannerKey, withBannerVersion } from "@/app/lib/bannerVersions";
import useBannerVersions from "@/app/hooks/useBannerVersions";

const ITEMS_PER_PAGE = 20;

const useResultSearchCategory = () => {
  const [loadingAddProductCar, setLoadingAddProductCar] = useState<
    Record<any, boolean>
  >({});
  const { requestPost } = useService();
  const { hasToken, setDataModal } = useTheContext();
  const { addToCart, isAdding } = useAddToCart();

  const [page, setPage] = useState<number>(1);
  const prevPageRef = useRef(page);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathName = usePathname();

  const bannerVersions = useBannerVersions();
  const banners_x_categoria = useMemo(
    () =>
      getCategoryBannersForUi().map((banner) => ({
        ...banner,
        pathImg: withBannerVersion(
          banner.pathImg,
          bannerVersions?.[bannerKey.categoria(banner.category)],
        ),
      })),
    [bannerVersions],
  );
  const handleChangePage = (
    event: React.ChangeEvent<unknown>,
    value: number,
  ) => {
    // Actualizar el estado de la página para que el componente se re-renderice
    setPage(value);

    // Mantener todos los parámetros existentes y solo actualizar la página
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", value.toString());

    router.replace(`${pathName}?${params.toString()}`, { scroll: false });

    // La llamada manual a window.scrollTo ya no es necesaria.
  };

  const startIndex = (page - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;

  const handleAddProductCart = async (productProp: ProductI) => {
    setLoadingAddProductCar((prev) => ({
      ...prev,
      [productProp.idProduct]: true,
    }));
    try {
      await addToCart(productProp, { quantity: 1, quantityMode: "increment" });
    } finally {
      setLoadingAddProductCar((prev) => ({
        ...prev,
        [productProp.idProduct]: false,
      }));
    }
  };

  const handleComprarAhora = (dataProduct: ProductI) => {
    openBranchSelectorModal(setDataModal, hasToken, dataProduct, {
      comprarAhora: true,
    });
  };

  return {
    handleAddProductCart,
    isAdding,
    loadingAddProductCar,
    page,
    setPage,
    startIndex,
    endIndex,
    handleChangePage,
    itemsPerPage: ITEMS_PER_PAGE,
    prevPageRef,
    handleComprarAhora,
    banners_x_categoria,
  };
};

export default useResultSearchCategory;
