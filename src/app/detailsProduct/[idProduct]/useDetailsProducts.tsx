"use client";

import { ChangeEvent, useState } from "react";
import ProductI from "../../interfaces/products/product.interface";
import useService from "../../services/useService";
import useProveedores from "@/app/services/proveedores/useProveedores";
import useAddToCart from "@/app/hooks/useAddToCart";

const useDetailsProduct = () => {
  const [quantity, setQuantity] = useState<number | string>(1);
  const { onRouterLink } = useService();
  const { requestGetProveedor } = useProveedores();
  const [loadingAddProduct, setLoadingAddProduct] = useState<boolean>(false);
  const [openModal, setOpenModal] = useState<boolean>(false);
  const [changeImg, setChangeImg] = useState<string>("");
  const { addToCart } = useAddToCart();

  // const [dataProduct, setProduct] = useState<ProductI>({
  //   categoryId: "",
  //   createdAt: "",
  //   description: "",
  //   idProduct: "",
  //   imageUrl: [],
  //   name: "",
  //   price: "",
  //   providerId: "",
  //   quantity: 0,
  //   stock: 0,
  //   reviews: [],
  //   rating: 0,
  //   sku: "",
  //   caracteristicas: [],
  // });

  const handleAdd = (stockProp: number) => {
    const newQuantity = Number(quantity) + 1;

    if (newQuantity > stockProp) {
      return;
    }
    setQuantity(newQuantity);
  };

  const handleSubstract = () => {
    const newQuantity = Number(quantity) > 1 ? Number(quantity) - 1 : 1;
    setQuantity(newQuantity);
  };

  const handleAddProductCart = async (
    dataProduct: ProductI,
    quantityProp: number,
  ) => {
    const stock = Number(dataProduct?.stock);
    if (stock <= 0) return;

    setLoadingAddProduct(true);
    try {
      await addToCart(dataProduct, {
        quantity: quantityProp,
        quantityMode: "increment",
        isDetails: true,
      });
    } finally {
      setLoadingAddProduct(false);
    }
  };

  const handleOnChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    if (value == "") {
      setQuantity("");
    } else {
      setQuantity(Number(value));
    }
  };

  const handleKeyBoard = (
    event: React.KeyboardEvent<HTMLInputElement>,
    dataProduct: ProductI,
  ) => {
    if (quantity != "" && quantity != 0 && event.key == "Enter") {
      handleAddProductCart(dataProduct, Number(quantity));
    }
  };

  // const handleGetDataProduct = async (idProduct: any) => {
  //   try {
  //     const resp = await requestGetProveedor(`/getProduct/${idProduct}`);
  //     if (resp.status == 200) {
  //       const data = resp.data;
  //       setProduct(data.data.data);
  //     }
  //   } catch (error) {}
  // };

  return {
    quantity,
    loadingAddProduct,
    openModal,
    changeImg,
    // dataProduct,
    setOpenModal,
    setChangeImg,
    handleAdd,
    handleSubstract,
    handleAddProductCart,
    handleOnChange,
    handleKeyBoard,
    // handleGetDataProduct,
  };
};

export default useDetailsProduct;
