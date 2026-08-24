"use client";

import { useEffect, useState } from "react";
import { useTheContext } from "../services/globalContext";
import { getAuthToken } from "../utils/authStorage";
import { isTokenExpired } from "../utils/authToken";

/**
 * Sesión activa reactiva. En SSR/hidratación no lee localStorage para evitar mismatch.
 */
export function useIsLoggedIn(): boolean {
  const { hasToken } = useTheContext();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (hasToken === true) return true;
  if (hasToken === false) return false;

  if (!mounted) return false;

  const token = getAuthToken();
  return Boolean(token && !isTokenExpired(token));
}

export default useIsLoggedIn;
