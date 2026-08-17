"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import { isTokenExpired } from "../utils/authToken";
import { clearAuthSession } from "../utils/authStorage";

/**
 * Redirige a /principal si no hay sesión activa o el token expiró.
 */
export function useAuthGuard() {
  const router = useRouter();
  const { hasToken, setHasToken } = useTheContext();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;

    if (!token) {
      setIsAuthenticated(false);
      setHasToken(false);
      router.replace("/principal");
      return;
    }

    if (isTokenExpired(token)) {
      clearAuthSession();
      setHasToken(false);
      setIsAuthenticated(false);
      router.replace("/principal");
      return;
    }

    setIsAuthenticated(true);
  }, [hasToken, router, setHasToken]);

  return { isAuthenticated };
}

export default useAuthGuard;
