"use client";

import { useEffect, useMemo, useState } from "react";
import { useTheContext } from "../services/globalContext";
import {
  DEFAULT_PROFILE_PHOTO_URL,
  resolveProfilePhotoUrl,
} from "../utils/profilePhoto";

/** Misma foto en perfil, menú Mi cuenta y drawer. La caché solo se lee tras montar. */
export default function useResolvedProfilePhotoUrl() {
  const { rutaImgPerfil } = useTheContext();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return useMemo(() => {
    const current = rutaImgPerfil?.trim() || "";
    if (!mounted) return current || DEFAULT_PROFILE_PHOTO_URL;

    // Solo foto propia del sistema; sin foto → user gris (nunca Google).
    return resolveProfilePhotoUrl(current);
  }, [mounted, rutaImgPerfil]);
}
