"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import useStorage from "@/app/services/useStorage";
import {
  isActiveCheckoutBeyondDelivery,
  invalidateDeliveryAfterCartChange,
} from "@/app/utils/checkoutValidation";
import { CheckoutStep, checkoutRoutes } from "@/app/components/timeline/checkoutSteps";
import { useState } from "react";
import { MdArrowBackIosNew, MdArrowForwardIos } from "react-icons/md";

const useCard = () => {
  const { setDataCart, setDataModal, hasToken, dataCart } =
    useTheContext();
  const { requestPost, onRouterLink } = useService();
  const { handleWriteStorageDataCart } = useStorage();
  const [loadingAgregar, setLoadingAgregar] = useState<boolean>(false);

  const warnCheckoutCartMutation = (nextCart: ProductI[]) => {
    if (!isActiveCheckoutBeyondDelivery()) return false;

    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Carrito modificado durante el checkout",
      message:
        "Al agregar productos ahora deberás configurar de nuevo las opciones de entrega (cada proveedor/sucursal tiene las suyas).",
      confirmLabel: "Entendido",
      cancelLabel: "Cancelar",
      onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      onConfirm: () => {
        invalidateDeliveryAfterCartChange(nextCart);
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
      setDataModal({
        isOpen: true,
        message: "Tu sesión expiro, debes iniciar sesión nuevamente.",
        title: "Sesión expirada",
        onClose: () => {
          // location.href = "/principal";
          //  localStorage.clear();
          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        onConfirm: async () => {
          // location.href = "/principal";
          //  localStorage.clear();

          setDataModal((prev) => ({ ...prev, isOpen: false }));
        },
        type: "info",
      });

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
      const stored = dataCart.length
        ? dataCart
        : JSON.parse(
            localStorage.getItem("dataCartStorage") || "[]",
          );

      const products: ProductI[] = Array.isArray(stored) ? [...stored] : [];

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
          storeId: product.storeId,
        },
        "/cart/addProduct",
      );

      setLoadingAgregar(false);

      if (resp && resp.status == 200) {
        handleWriteStorageDataCart(products);
        if (isActiveCheckoutBeyondDelivery()) {
          warnCheckoutCartMutation(products);
        }
      }
    } catch (error: any) {
      setLoadingAgregar(false);

      setDataModal({
        isOpen: true,
        title: "Error",
        type: "error",
        message: error.response.message || error.message,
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
