"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import useStorage from "@/app/services/useStorage";
import useCartSync from "@/app/hooks/useCartSync";
import {
  isActiveCheckoutBeyondDelivery,
  detectNewDeliveryGroups,
  normalizeProductsSnapshot,
} from "@/app/utils/checkoutValidation";
import { CheckoutStep, checkoutRoutes } from "@/app/components/timeline/checkoutSteps";
import { openSessionExpiredModal } from "@/app/utils/sessionExpiredModal";
import { useState } from "react";
import { MdArrowBackIosNew, MdArrowForwardIos } from "react-icons/md";

const useCard = () => {
  const { setDataCart, setDataModal, hasToken, dataCart } =
    useTheContext();
  const { requestPost, onRouterLink } = useService();
  const { handleWriteStorageDataCart } = useStorage();
  const { refreshCartFromServer } = useCartSync();
  const [loadingAgregar, setLoadingAgregar] = useState<boolean>(false);

  const warnCheckoutCartMutation = () => {
    if (!isActiveCheckoutBeyondDelivery()) return false;

    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Nuevo proveedor o sucursal",
      message:
        "Agregaste productos de otro proveedor o sucursal. Debes configurar las opciones de entrega para ese grupo antes de continuar.",
      confirmLabel: "Entendido",
      cancelLabel: "Cancelar",
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: () => {
        setDataModal((prev) => ({ ...prev, isOpen: false }));
        onRouterLink(checkoutRoutes[CheckoutStep.OPCIONES_ENTREGA]);
      },
    });
    return true;
  };

  const ratingProgress = [
    {
      id: 1,
      rating: 5,
    },
    {
      id: 2,
      rating: 4,
    },
    {
      id: 3,
      rating: 3,
    },
    {
      id: 4,
      rating: 2,
    },
    {
      id: 5,
      rating: 1,
    },
  ];

  const handleAddProductCart = async (product: ProductI) => {
    if (!hasToken) {
      openSessionExpiredModal(setDataModal);
      return;
      // const stored = localStorage.getItem("dataCart");
      // const products: (typeof product)[] = stored ? JSON.parse(stored) : [];
      // const existingProductIndex = products.findIndex(
      //   (p: any) => p.idProduct == product.idProduct,
      // );

      // if (existingProductIndex != -1) {
      //   products[existingProductIndex].quantity += 1;
      // } else {
      //   products.push({
      //     ...product,
      //     quantity: 1,
      //   });
      // }

      // localStorage.setItem("dataCart", JSON.stringify(products));

      // setDataNotification({
      //   open: true,
      //   handleClose: () =>
      //     setDataNotification((prevNoti) => ({
      //       ...prevNoti,
      //       open: false,
      //     })),
      //   message: `${product.name} agregado al carrito correctamente`,
      //   type: "success",
      // });

      // setDataCart(JSON.parse(localStorage.getItem("dataCart") || "") || []);
      //       return;
    }

    if (Number(product.providerId) !== 1) {
      setDataModal({
        isOpen: true,
        title: "Selecciona sucursal",
        message:
          "Para productos TechSmart o Dicotech debes elegir la sucursal desde la página del producto.",
        type: "info",
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          onRouterLink(`/detailsProduct/${product.idProduct}`);
        },
      });
      return;
    }

    try {
      const products: ProductI[] = [...dataCart];

      const existingProductIndex = products.findIndex(
        (p) =>
          Number(p.idProduct) === Number(product.idProduct) &&
          String(p.storeId ?? "") === String(product.storeId ?? ""),
      );

      const stock = Number(product?.stock);

      if (existingProductIndex !== -1) {
        const currentQuantity = Number(products[existingProductIndex].quantity);
        if (currentQuantity >= stock) return;
        products[existingProductIndex].quantity = currentQuantity + 1;
      } else {
        if (stock <= 0) return;
        products.push({ ...product, quantity: 1 });
      }

      setLoadingAgregar(true);

      const resp = await requestPost(
        {
          idProduct: Number(product?.idProduct),
          quantity:
            existingProductIndex !== -1
              ? Number(products[existingProductIndex].quantity)
              : 1,
          isDetails: false,
          storeId: product.storeId ?? null,
          quantityMode: "set",
        },
        "/cart/addProduct",
      );

      setLoadingAgregar(false);

      if (resp && resp.status == 200) {
        const items = await refreshCartFromServer();
        if (items) {
          const previousSnapshot = normalizeProductsSnapshot(dataCart);
          const nextSnapshot = normalizeProductsSnapshot(items);
          const newDeliveryGroup = detectNewDeliveryGroups(
            previousSnapshot,
            nextSnapshot,
          );

          handleWriteStorageDataCart(items);

          if (isActiveCheckoutBeyondDelivery() && newDeliveryGroup) {
            warnCheckoutCartMutation();
          }
        }
      }
    } catch (error: any) {
      setLoadingAgregar(false);

      setDataModal({
        isOpen: true,
        title: "Error",
        type: "error",
        message:
          error?.response?.data?.message ||
          error.response?.message ||
          error.message ||
          "No se pudo agregar el producto al carrito",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    }
  };
  const calcPorcentaje = (
    product: ProductI,
    progressRating: { rating: number },
  ) => {
    const match = product.starPercentages?.find(
      (sp) => sp.rating === progressRating.rating,
    );

    return {
      percentage: match?.percentage ?? 0,
      rating: progressRating.rating,
    };
  };

  const CustomPrevArrow = (props: any) => {
    const { className, style, onClick } = props;
    return (
      <div
        className={className}
        onClick={onClick}
        style={{
          ...style,
          left: 5,
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MdArrowBackIosNew size={20} color="#BB3D4B" />
      </div>
    );
  };

  const CustomNextArrow = (props: any) => {
    const { className, style, onClick } = props;
    return (
      <div
        className={className}
        onClick={onClick}
        style={{
          ...style,
          right: 5,
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MdArrowForwardIos size={20} color="#BB3D4B" />
      </div>
    );
  };

  return {
    handleAddProductCart,
    calcPorcentaje,
    CustomPrevArrow,
    CustomNextArrow,
    loadingAgregar,
    ratingProgress,
  };
};

export default useCard;
