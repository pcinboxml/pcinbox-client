"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useTheContext } from "../services/globalContext";
import { isAuthGoogle } from "../utils/authStorage";
import { resolveProfilePhotoUrl } from "../utils/profilePhoto";

/** Misma foto en perfil, menú Mi cuenta y drawer. La caché solo se lee tras montar. */
export default function useResolvedProfilePhotoUrl() {
  const { rutaImgPerfil } = useTheContext();
  const { data: session } = useSession();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return useMemo(() => {
    const current = rutaImgPerfil?.trim() || "";
    if (!mounted) return current || "/user.jpeg";

    return resolveProfilePhotoUrl(current, {
      googleImageUrl: isAuthGoogle() ? session?.user?.image : null,
      sessionEmail: session?.user?.email,
    });
  }, [mounted, rutaImgPerfil, session?.user?.image, session?.user?.email]);
}
