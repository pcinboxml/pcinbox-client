"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import { isTokenExpired } from "../utils/authToken";

/**
 * Redirige a /principal si no hay sesión activa o el token expiró.
 */
export function useAuthGuard() {
  const router = useRouter();
  const { hasToken } = useTheContext();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;

    if (!token) {
      setIsAuthenticated(false);
      router.replace("/principal");
      return;
    }

    if (isTokenExpired(token)) {
      localStorage.removeItem("token");
      setIsAuthenticated(false);
      router.replace("/principal");
      return;
    }

    setIsAuthenticated(true);
  }, [hasToken, router]);

  return { isAuthenticated };
}

export default useAuthGuard;
