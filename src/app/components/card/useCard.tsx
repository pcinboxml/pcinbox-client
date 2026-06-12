"use client";

import ProductI from "@/app/interfaces/products/product.interface";
import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { useState } from "react";
import { MdArrowBackIosNew, MdArrowForwardIos } from "react-icons/md";

const useCard = () => {
  const { setDataCart, setDataModal, setDataNotification, hasToken, dataCart } =
    useTheContext();
  const { requestPost } = useService();

  const [loadingAgregar, setLoadingAgregar] = useState<boolean>(false);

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
      // return;
    }

    try {
      const stored = localStorage.getItem("dataCartStorage");
      const products: (typeof product)[] = stored ? JSON.parse(stored) : [];

      const existingProductIndex = products.findIndex(
        (p: any) =>
          Number(p.idProduct) === Number(product.idProduct) &&
          Number(p.storeId) === Number(product.storeId),
      );

      const stock = Number(product?.stock);

      if (existingProductIndex !== -1) {
        const currentQuantity = products[existingProductIndex].quantity;

        // Validar límite de stock
        if (currentQuantity >= stock) {
          return;
        }

        products[existingProductIndex].quantity += 1;
      } else {
        // Si el stock es 0 tampoco agregar
        if (stock <= 0) return;

        products.push({
          ...product,
          quantity: 1,
        });
      }

      localStorage.setItem("dataCartStorage", JSON.stringify(products));
      setLoadingAgregar(true);

      const resp = await requestPost(
        {
          idProduct: Number(product?.idProduct),
          quantity: 1,
          price: product.price,
          isDetails: false,
        },
        "/cart/addProduct",
      );

      setLoadingAgregar(false);

      if (resp && resp.status == 200) {
        // setDataNotification({
        //   open: true,
        //   handleClose: () =>
        //     setDataNotification((prevNoti) => ({
        //       ...prevNoti,
        //       open: false,
        //     })),
        //   message: "Producto agregado al carrito correctamente",
        //   type: "success",
        // });

        setDataCart((prev) => {
          const existingProduct = prev.find(
            (item) => Number(item.idProduct) === Number(product.idProduct),
          );
          if (existingProduct) {
            return prev.map((item) =>
              Number(item.idProduct) == Number(existingProduct.idProduct)
                ? { ...item, quantity: Number(item.quantity) + Number(1) }
                : item,
            );
          } else {
            return [
              ...prev,
              {
                categoryId: product.categoryId,
                createdAt: product.createdAt,
                description: product.description,
                idProduct: product.idProduct,
                imageUrl: product.imageUrl,
                name: product.name,
                price: product.price,
                providerId: product.providerId,
                stock: product.stock,
                rating: product.rating,
                reviews: product.reviews,
                sku: product.sku,
                quantity: 1,
                isPC: product?.isPC,
                isPc: product?.isPc,
                caracteristicas: product?.caracteristicas,
                height: product?.height,
                idProductExt: product?.idProductExt,
                product_stock: product?.product_stock,
                largo: product?.largo,
                storeId: product?.storeId,
                upc: product?.upc,
                width: product?.width,
              },
            ];
          }
        });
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
    if (product.starPercentages) {
      const match = product.starPercentages.find(sp => sp.rating === progressRating.rating);
      if (match) {
        return {
          percentage: match.percentage,
          rating: progressRating.rating,
        };
      }
    }

    const productReviews = product.reviews ?? [];
    const totalReviews = productReviews.length;
    const ratingCount = productReviews.filter(
      (r) => r.rating === progressRating.rating,
    ).length;

    const percentage =
      totalReviews > 0 ? (ratingCount / totalReviews) * 100 : 0;

    return {
      percentage,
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
