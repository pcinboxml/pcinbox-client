"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import {
  CHECKOUT_STORAGE_KEYS,
  syncCheckoutProductsSnapshot,
} from "@/app/utils/checkoutStorage";
import useStorage from "@/app/services/useStorage";
import useCartSync from "@/app/hooks/useCartSync";
import { CheckoutStep } from "@/app/components/timeline/checkoutSteps";
import { SetStateAction, useMemo, useState } from "react";
import {
  isTechSmartBranchDisabled,
  TECHSMART_PROVIDER_ID,
} from "@/app/utils/checkoutProviders";

const GridBranchSelector = () => {
  const { requestPost, onRouterLink } = useService();
  const { setDataCart, setDataModal, dicotechBranches } = useTheContext();
  const { activateBuyNow, handleWriteStorageDataCart } = useStorage();
  const { refreshCartFromServer } = useCartSync();
  const [quantities, setQuantities] = useState<Record<number, number | "">>({});

  const [loadingByBranch, setLoadingByBranch] = useState<
    Record<number, boolean>
  >({});

  const showTechSmartBranchBlockedModal = () => {
    setDataModal({
      isOpen: true,
      title: "Sucursal no disponible",
      message:
        "La sucursal CDMX no está disponible para compras de productos TechSmart. Selecciona GDL.",
      type: "info",
      showActions: true,
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
    });
  };

  const assertTechSmartBranchAllowed = (product: ProductI, sucursal: any) => {
    if (Number(product.providerId) !== TECHSMART_PROVIDER_ID) {
      return true;
    }

    const branchName = sucursal?.branches?.name || sucursal?.name || "";
    if (isTechSmartBranchDisabled(branchName)) {
      showTechSmartBranchBlockedModal();
      return false;
    }

    return true;
  };

  const handleBuyNowProduct = async (
    productSelected: ProductI,
    quantity: number,
    sucursal: any,
  ) => {
    if (!assertTechSmartBranchAllowed(productSelected, sucursal)) {
      return;
    }

    try {
      const buyNowPayload: ProductI = {
        ...productSelected,
        categoryId: productSelected!.categoryId,
        createdAt: productSelected!.createdAt,
        description: productSelected!.description,
        idProduct: productSelected!.idProduct,
        imageUrl: productSelected!.imageUrl,
        name: productSelected!.name,
        price: productSelected!.price,
        providerId: productSelected!.providerId,
        stock: productSelected!.stock,
        rating: productSelected!.rating,
        reviews: productSelected!.reviews,
        quantity: Number(quantity),
        sku: productSelected!.sku,
        isPC: productSelected?.isPC,
        isPc: productSelected?.isPc,
        caracteristicas: productSelected?.caracteristicas,
        height: productSelected?.height,
        idProductExt: productSelected?.idProductExt,
        largo: productSelected?.largo,
        storeId: sucursal?.idBranche ?? productSelected?.storeId,
        upc: productSelected?.upc,
        width: productSelected?.width,
        product_stock: productSelected?.product_stock,
      };

      activateBuyNow(buyNowPayload);
      localStorage.setItem(
        CHECKOUT_STORAGE_KEYS.CHECKOUT_STEP,
        String(CheckoutStep.CONFIRMAR_PRODUCTOS),
      );
      syncCheckoutProductsSnapshot([
        {
          idProduct: buyNowPayload.idProduct,
          quantity: Number(quantity),
          storeId: buyNowPayload.storeId,
        },
      ]);
      setDataModal((prev) => ({ ...prev, isOpen: false }));
      onRouterLink("/confirma-productos");
    } catch (error) {
      setDataModal({
        isOpen: true,
        title: "Error",
        message: "Ocurrio un error al comprar ahora el producto",
        type: "error",
        showActions: true,
        onClose: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
      });
    }
  };

  const handleAddProductCart = async (
    product: ProductI,
    quantity: number,
    price: string,
    sucursal: any,
  ) => {
    if (!assertTechSmartBranchAllowed(product, sucursal)) {
      return;
    }

    try {
      setLoadingByBranch((prev) => ({
        ...prev,
        [sucursal?.id]: true,
      }));

      const resp = await requestPost(
        {
          idProduct: Number(product?.idProduct),
          quantity: quantity,
          storeId: sucursal?.idBranche,
          quantityMode: "add",
        },
        "/cart/addProduct",
      );

      setLoadingByBranch((prev) => ({
        ...prev,
        [sucursal?.id]: false,
      }));

      if (resp!.status == 200) {
        const items = await refreshCartFromServer();
        if (items) handleWriteStorageDataCart(items);
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      }
    } catch (error) {
      setLoadingByBranch((prev) => ({
        ...prev,
        [sucursal?.id]: false,
      }));
    } finally {
      setLoadingByBranch((prev) => ({
        ...prev,
        [sucursal?.id]: false,
      }));
    }
  };

  const handleChangeQuantity = (branchId: number, value: string) => {
    if (value === "") {
      setQuantities((prev) => ({
        ...prev,
        [branchId]: "",
      }));
      return;
    }

    const quantity = Number(value);

    setQuantities((prev) => ({
      ...prev,
      [branchId]: quantity,
    }));
  };

  const branchesDico = useMemo(
    () =>
      dicotechBranches
        .filter((branch) => branch.externalStoreId != null)
        .map((branch) => ({
          idStore: Number(branch.externalStoreId),
          name: branch.name,
        })),
    [dicotechBranches],
  );

  return {
    quantities,
    loadingByBranch,
    branchesDico,
    handleAddProductCart,
    handleBuyNowProduct,
    handleChangeQuantity,
  };
};

export default GridBranchSelector;
