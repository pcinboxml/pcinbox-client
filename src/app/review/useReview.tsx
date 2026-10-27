"use client";



import { useCallback, useState } from "react";

import useProveedores from "../services/proveedores/useProveedores";

import ProductI from "../interfaces/products/product.interface";

import { useTheContext } from "../services/globalContext";

import useService from "../services/useService";
import {
  readListViewSession,
  writeListViewSession,
} from "../components/pagination/listViewSession";
import { rememberNewestCartLine } from "../utils/cartAddedOrder";

const reviewSessionKey = (idProduct: number) => `review:${idProduct}`;

const ReviewsRating = [

  { id: 1, rating: 5 },

  { id: 2, rating: 4 },

  { id: 3, rating: 3 },

  { id: 4, rating: 2 },

  { id: 5, rating: 1 },

];



const REVIEWS_PER_PAGE = 5;



export type ReviewPagination = {

  page: number;

  limit: number;

  total: number;

  totalPages: number;

};



const useReview = () => {

  const { setDataCart } = useTheContext();

  const { requestGetProveedor } = useProveedores();

  const { requestPost } = useService();



  const [dataProduct, setDataProduct] = useState<ProductI | null | undefined>(

    undefined,

  );

  const [reviews, setReviews] = useState<ProductI["reviews"]>([]);

  const [reviewsLoading, setReviewsLoading] = useState(false);

  const [reviewPage, setReviewPage] = useState(1);

  const [reviewSort, setReviewSort] = useState("1");

  const [reviewPagination, setReviewPagination] = useState<ReviewPagination>({

    page: 1,

    limit: REVIEWS_PER_PAGE,

    total: 0,

    totalPages: 0,

  });

  const [loadingAddProductCar, setLoadingAddProductCar] =

    useState<boolean>(false);



  const fetchReviews = useCallback(

    async (idProduct: number, page: number, sort: string) => {

      setReviewsLoading(true);

      try {

        const resp = await requestGetProveedor(

          `/getProductReviews/${idProduct}?page=${page}&limit=${REVIEWS_PER_PAGE}&sort=${sort}`,

        );



        if (resp.status === 200) {

          const payload = resp.data?.data;

          setReviews(payload?.reviews ?? []);

          setReviewPagination(

            payload?.pagination ?? {

              page,

              limit: REVIEWS_PER_PAGE,

              total: 0,

              totalPages: 0,

            },

          );

        } else {

          setReviews([]);

          setReviewPagination({

            page: 1,

            limit: REVIEWS_PER_PAGE,

            total: 0,

            totalPages: 0,

          });

        }

      } catch {

        setReviews([]);

        setReviewPagination({

          page: 1,

          limit: REVIEWS_PER_PAGE,

          total: 0,

          totalPages: 0,

        });

      } finally {

        setReviewsLoading(false);

      }

    },

    [requestGetProveedor],

  );



  const handleGetProduct = async (idProduct: number) => {

    try {

      const resp = await requestGetProveedor(`/getProduct/${idProduct}`);

      const status = await resp.status;

      const data = await resp.data;

      if (status == 200) {

        setDataProduct({

          ...data?.data?.data,

          active: data.data.data.active,

          caracteristicas: data.data.data.caracteristicas,

          categoryId: data.data.data.categoryId,

          createdAt: data.data.data.createdAt,

          description: data.data.data.description,

          height: data.data.data.height,

          idProduct: data.data.data.idProduct,

          idProductExt: data.data.data.idProductExt,

          imageUrl: data?.data?.data?.imageUrl,

          image_url: data?.data?.data?.image_url,

          isPC: data?.data?.data?.isPC,

          largo: data?.data?.data?.largo,

          marcaId: data?.data?.data?.marcaId,

          name: data?.data?.data?.name,

          peso: null,

          price: data?.data?.data?.price,

          product_stock: data?.data?.data?.product_stock,

          providerId: data?.data?.data?.providerId,

          rating: data?.data?.data?.averageRating || 0,

          reviews: [],

          sku: data?.data?.data?.sku,

          stock: data?.data?.data?.stock,

          upc: data?.data?.data?.upc,

          width: data?.data?.data?.width,

          quantity: 0,

          reviewsCount: data?.data?.data?.reviewsCount,

          averageRating: data?.data?.data?.averageRating,

          starCounts: data?.data?.data?.starCounts,

          starPercentages: data?.data?.data?.starPercentages,

        });

        const session = readListViewSession<{ page: number; sort: string }>(
          reviewSessionKey(idProduct),
        );
        const startPage = session?.page ?? 1;
        const startSort = session?.sort ?? "1";

        setReviewPage(startPage);
        setReviewSort(startSort);
        await fetchReviews(idProduct, startPage, startSort);

      } else {

        setDataProduct(null);

      }

    } catch {

      setDataProduct(null);

    }

  };



  const handleAddProductCart = async (productProp: ProductI) => {

    try {

      setLoadingAddProductCar(true);



      const resp = await requestPost(

        {

          idProduct: Number(productProp?.idProduct),

          quantity: 1,

          price: productProp.price,

          isDetails: false,

        },

        "/cart/addProduct",

      );



      setLoadingAddProductCar(false);



      if (resp.status == 200) {

        setDataCart((prev) => {

          const existingProduct = prev.find(

            (item) => Number(item.idProduct) === Number(productProp.idProduct),

          );

          if (existingProduct) {

            return prev.map((item) =>

              Number(item.idProduct) == Number(existingProduct.idProduct)

                ? { ...item, quantity: Number(item.quantity) + Number(1) }

                : item,

            );

          }



          rememberNewestCartLine(productProp);

          return [

            ...prev,

            {

              categoryId: productProp.categoryId,

              createdAt: productProp.createdAt,

              description: productProp.description,

              idProduct: productProp.idProduct,

              imageUrl: productProp.imageUrl,

              name: productProp.name,

              price: productProp.price,

              providerId: productProp.providerId,

              stock: productProp.stock,

              rating: productProp.rating,

              reviews: productProp.reviews,

              sku: productProp.sku,

              quantity: 1,

              isPC: productProp?.isPC,

              isPc: productProp?.isPc,

              caracteristicas: productProp?.caracteristicas,

              height: productProp?.height,

              idProductExt: productProp?.idProductExt,

              largo: productProp?.largo,

              product_stock: productProp?.product_stock,

              storeId: productProp?.storeId,

              upc: productProp?.upc,

              width: productProp?.width,

            },

          ];

        });

      }

    } catch {

      setLoadingAddProductCar(false);

    }

  };



  const handleChangeOrdenar = (value: string) => {
    if (!dataProduct?.idProduct) return;

    const id = Number(dataProduct.idProduct);
    setReviewSort(value);
    setReviewPage(1);
    writeListViewSession(reviewSessionKey(id), { page: 1, sort: value });
    fetchReviews(id, 1, value);
  };



  const handleChangeReviewPage = (
    _event: React.ChangeEvent<unknown>,
    value: number,
  ) => {
    if (!dataProduct?.idProduct) return;

    const id = Number(dataProduct.idProduct);
    setReviewPage(value);
    writeListViewSession(reviewSessionKey(id), {
      page: value,
      sort: reviewSort,
    });
    fetchReviews(id, value, reviewSort);
  };



  const calcPorcentaje = (product: ProductI | null | undefined, rating: number) => {
    const reviews = product?.reviews ?? [];
    const totalReviews = reviews.length;
    const ratingCount = reviews.filter((item) => item.rating === rating).length;
    const percentage =
      totalReviews > 0 ? (ratingCount / totalReviews) * 100 : 0;

    return { percentage, ratingCount };
  };

  return {

    handleGetProduct,

    handleAddProductCart,

    handleChangeOrdenar,

    calcPorcentaje,

    handleChangeReviewPage,

    dataProduct,

    setDataProduct,

    reviews,

    reviewsLoading,

    reviewPage,
    reviewSort,
    reviewPagination,

    loadingAddProductCar,

    ReviewsRating,

  };

};



export default useReview;

