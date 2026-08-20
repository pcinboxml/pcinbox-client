"use client";

import { ChangeEvent, SyntheticEvent, useState } from "react";
import ProductI from "../interfaces/products/product.interface";
import { useTheContext } from "./globalContext";
import useService from "./useService";
import useAddToCart from "../hooks/useAddToCart";
import { FavoritesI } from "../interfaces/favorites/favorites.interface";
import { openActionErrorModal } from "../utils/actionErrorModal";

const useFavorites = () => {
  const {
    dataFavorites,
    setDataFavorites,
    setDataNotification,
    setDataCart,
    setTotalFavorites,
    setDataModal,
  } = useTheContext();
  const { requestPost, requestGet } = useService();
  const { addToCart } = useAddToCart();

  const [loadingFavorite, setLoadingFavorite] = useState<boolean>(false);
  const [loadingRemoveFavorite, setLoadingRemoveFavorite] =
    useState<boolean>(false);

  const [loadingAddCartFavorite, setLoadingAddCartFavorite] =
    useState<boolean>(false);

  const [loadingAddId, setLoadingAddId] = useState<string | null>(null);
  const [loadingRemoveId, setLoadingRemoveId] = useState<string | null>(null);

  const closeModal = () =>
    setDataModal((prev) => ({
      ...prev,
      isOpen: false,
    }));

  const handleGetDataFavorites = async (query?: {
    page?: number;
    limit?: number;
    search?: string;
    sort?: string;
  }) => {
    try {
      const params = new URLSearchParams();
      params.set("page", String(query?.page ?? 1));
      params.set("limit", String(query?.limit ?? 20));
      const search = query?.search?.trim();
      if (search) params.set("search", search);
      if (query?.sort && query.sort !== "date") {
        params.set("sort", query.sort);
      }

      const resp = await requestGet(
        `/favorites/getFavoritesUser?${params.toString()}`,
      );

      if (resp.status == 200) {
        const data = await resp.data;
        setDataFavorites((data.data.data ?? []).slice(0, 3));
        return data.data as {
          data: FavoritesI[];
          totalPages: number;
          totalItems: number;
        };
      }
    } catch (error) {
      // No vaciar favoritos: error ≠ lista vacía.
    }
    return null;
  };

  const handleAddFavorites = async (favorite: ProductI) => {
    try {
      const existInFavorites = dataFavorites.some(
        (item: FavoritesI) =>
          Number(item.productId) === Number(favorite.idProduct),
      );

      if (existInFavorites) {
        const productName = favorite.name?.trim() || "Este producto";
        setDataModal({
          title: "Ya está en favoritos",
          isOpen: true,
          message: `${productName} ya se encuentra en tu lista de favoritos.`,
          type: "info",
          showActions: true,
          onClose: closeModal,
          onConfirm: closeModal,
        });
        return;
      }

      setLoadingFavorite(true);

      const resp = await requestPost(
        {
          idProduct: Number(favorite.idProduct),
        },
        "/favorites/addFavorites",
      );

      setLoadingFavorite(false);

      if (resp.status == 200) {
        const data = await resp.data;
        const payload = data?.data ?? {};

        if (payload.favorite) {
          setDataFavorites((prev) => {
            const without = (prev ?? []).filter(
              (item) =>
                Number(item.productId) !== Number(favorite.idProduct),
            );
            return [payload.favorite, ...without].slice(0, 3);
          });
        } else if (Array.isArray(payload.data)) {
          setDataFavorites(payload.data.slice(0, 3));
        }

        const total = Number(payload.totalFavorites);
        if (!Number.isNaN(total)) {
          setTotalFavorites(total);
        } else {
          setTotalFavorites((prev) => prev + 1);
        }
      }
    } catch (error) {
      setLoadingFavorite(false);
      openActionErrorModal(setDataModal, {
        title: "No se pudo agregar a favoritos",
        message:
          "Revisa tu conexión e intenta de nuevo. Tus favoritos actuales se mantienen.",
      });
    }
  };

  const handleAddFavoriteCart = async (product: FavoritesI) => {
    const stock = Number(product?.products?.stock);
    if (stock <= 0) {
      openActionErrorModal(setDataModal, {
        title: "Sin stock",
        message:
          "Este producto ya no tiene existencias disponibles para agregar al carrito.",
      });
      return;
    }

    setLoadingAddId(String(product.productId) || null);
    setLoadingAddCartFavorite(true);
    try {
      await addToCart(
        {
          ...(product.products as ProductI),
          idProduct: String(product.products?.idProduct ?? product.productId),
        },
        { quantity: 1, quantityMode: "increment" },
      );
    } finally {
      setLoadingAddCartFavorite(false);
      setLoadingAddId(null);
    }
  };

  const handleSelectOrden = (event: ChangeEvent<HTMLSelectElement>) => {
    const { value } = event.target;

    const favoritesCopy = [...dataFavorites];

    if (value === "date") {
      const orderDate = favoritesCopy.sort(
        (a, b) =>
          new Date(b.createdAt || "").getTime() -
          new Date(a.createdAt || "").getTime(),
      );
      setDataFavorites([...orderDate]); // Aseguramos una nueva referencia
    } else if (value === "z_a") {
      const orderByNameDescription = favoritesCopy.sort((a, b) => {
        const nameA = a.products?.name ?? "";
        const nameB = b.products?.name ?? "";
        const descriptionA = a.products?.description ?? "";
        const descriptionB = b.products?.description ?? "";

        const nameComparison = nameB.localeCompare(nameA, undefined, {
          sensitivity: "base",
        });

        return nameComparison !== 0
          ? nameComparison
          : descriptionB.localeCompare(descriptionA, undefined, {
            sensitivity: "base",
          });
      });

      setDataFavorites([...orderByNameDescription]);
    } else if (value === "a_z") {
      const orderByNameDescription = favoritesCopy.sort((a, b) => {
        const nameA = a.products?.name ?? "";
        const nameB = b.products?.name ?? "";
        const descriptionA = a.products?.description ?? "";
        const descriptionB = b.products?.description ?? "";

        const nameComparison = nameA.localeCompare(nameB, undefined, {
          sensitivity: "base",
        });

        return nameComparison !== 0
          ? nameComparison
          : descriptionA.localeCompare(descriptionB, undefined, {
            sensitivity: "base",
          });
      });

      setDataFavorites([...orderByNameDescription]);
    } else if (value === "mayor_precio") {
      const orderByHighPrice = favoritesCopy.sort(
        (a, b) =>
          Number(b?.products?.price ?? 0) - Number(a?.products?.price ?? 0),
      );
      setDataFavorites([...orderByHighPrice]);
    } else if (value === "menor_precio") {
      const orderByLowPrice = favoritesCopy.sort(
        (a, b) =>
          Number(a?.products?.price ?? 0) - Number(b?.products?.price ?? 0),
      );
      setDataFavorites([...orderByLowPrice]);
    }
  };

  const handleRemoveFavorite = async (favorite: FavoritesI) => {
    try {
      setLoadingRemoveId(favorite.products?.idProduct?.toString()! || null);
      setLoadingRemoveFavorite(true);

      const resp = await requestPost(
        {
          idProduct: Number(favorite?.productId),
        },
        "/favorites/removeFavorites",
      );

      if (resp.status == 200) {
        const data = await resp.data;
        const payload = data?.data ?? {};
        const removedId = Number(
          payload.productId ?? favorite?.productId,
        );

        if (Array.isArray(payload.data)) {
          setDataFavorites(payload.data);
        } else {
          setDataFavorites((prev) =>
            (prev ?? []).filter(
              (item) => Number(item.productId) !== removedId,
            ),
          );
        }

        const total = Number(payload.totalFavorites);
        if (!Number.isNaN(total)) {
          setTotalFavorites(total);
        } else {
          setTotalFavorites((prev) => Math.max(0, prev - 1));
        }
        setLoadingRemoveFavorite(false);
        /*
        setDataNotification({
          open: true,
          handleClose: () =>
            setDataNotification((prevNoti) => ({
              ...prevNoti,
              open: false,
            })),
          message: `${favorite.products?.name} eliminado de favoritos correctamente`,
          type: "success",
        });
        */
      }
    } catch (error) {
      setLoadingRemoveFavorite(false);
      openActionErrorModal(setDataModal, {
        title: "No se pudo quitar de favoritos",
        message: "Revisa tu conexión e intenta de nuevo.",
      });
    } finally {
      setLoadingRemoveId(null);
    }
  };

  return {
    handleAddFavorites,
    handleGetDataFavorites,
    handleAddFavoriteCart,
    handleSelectOrden,
    handleRemoveFavorite,
    loadingAddId,
    loadingRemoveId,
    loadingFavorite,
    loadingAddCartFavorite,
  };
};

export default useFavorites;
