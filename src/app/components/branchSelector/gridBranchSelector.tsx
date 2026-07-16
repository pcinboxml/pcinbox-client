"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import useAddToCart from "@/app/hooks/useAddToCart";
import useCheckoutSession from "@/app/hooks/useCheckoutSession";
import { SetStateAction, useState } from "react";

const GridBranchSelector = () => {
  const { onRouterLink } = useService();
  const { addToCart } = useAddToCart();
  const { startBuyNow } = useCheckoutSession();
  const { setDataModal } = useTheContext();
  const [quantities, setQuantities] = useState<Record<number, number | "">>({});

  const [loadingByBranch, setLoadingByBranch] = useState<
    Record<number, boolean>
  >({});

  const handleBuyNowProduct = async (
    productSelected: ProductI,
    quantity: number,
    _sucursal: any,
  ) => {
    try {
      startBuyNow(
        {
          ...productSelected,
          storeId: _sucursal?.idBranche ?? _sucursal?.branchId ?? _sucursal?.branches?.idBranche ?? productSelected.storeId,
        },
        quantity,
      );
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
    _price: string,
    sucursal: any,
  ) => {
    try {
      setLoadingByBranch((prev) => ({
        ...prev,
        [sucursal?.id]: true,
      }));

      const result = await addToCart(
        {
          ...product,
          storeId: sucursal?.idBranche ?? sucursal?.branchId ?? sucursal?.branches?.idBranche ?? product.storeId,
        },
        {
          quantity,
          quantityMode: "increment",
          showFeedback: false,
        },
      );

      if (result.ok) {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
      }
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

  const branchesDico: { idStore: number; name: string }[] =
    (process.env.NEXT_PUBLIC_NODE_ENV === "local" || process.env.NEXT_PUBLIC_NODE_ENV === "qa")
      ? [
          {
            idStore: 4,
            name: "Arboledas",
          },
          {
            idStore: 26,
            name: "dicoags2",
          },
          {
            idStore: 16,
            name: "gdl",
          },
        ]
      : [
          {
            idStore: 34,
            name: "santafe",
          },
          {
            idStore: 30,
            name: "leon2",
          },
        ];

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
