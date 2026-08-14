"use client";

import { useRef } from "react";
import { useTheContext } from "../services/globalContext";
import { FavoritesI } from "../interfaces/favorites/favorites.interface";

type ConfirmRemoveFavoriteOptions = {
  favorite: FavoritesI;
  onConfirmRemove: (favorite: FavoritesI) => void | Promise<void>;
};

export default function useConfirmRemoveFavorite() {
  const { setDataModal } = useTheContext();
  const confirmingRef = useRef(false);

  const confirmRemoveFavorite = ({
    favorite,
    onConfirmRemove,
  }: ConfirmRemoveFavoriteOptions) => {
    const productName = favorite.products?.name ?? "este producto";

    confirmingRef.current = false;
    setDataModal({
      isOpen: true,
      type: "warning",
      title: "Eliminar de favoritos",
      message: `¿Deseas eliminar "${productName}" de tus favoritos?`,
      showActions: true,
      confirmLabel: "Sí",
      cancelLabel: "No",
      confirmLoading: false,
      onClose: () =>
        setDataModal((prev) => ({
          ...prev,
          isOpen: false,
          confirmLoading: false,
        })),
      onConfirm: async () => {
        if (confirmingRef.current) return;
        confirmingRef.current = true;
        setDataModal((prev) => ({ ...prev, confirmLoading: true }));
        try {
          await onConfirmRemove(favorite);
          setDataModal((prev) => ({
            ...prev,
            isOpen: false,
            confirmLoading: false,
          }));
        } catch {
          confirmingRef.current = false;
          setDataModal((prev) => ({ ...prev, confirmLoading: false }));
        }
      },
    });
  };

  return { confirmRemoveFavorite };
}
