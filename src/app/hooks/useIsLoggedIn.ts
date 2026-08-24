"use client";

import { useMemo } from "react";
import { useTheContext } from "../services/globalContext";
import { getAuthToken } from "../utils/authStorage";
import { isTokenExpired } from "../utils/authToken";

/** Sesión activa reactiva (contexto + fallback localStorage mientras hasToken es null). */
export function useIsLoggedIn(): boolean {
  const { hasToken } = useTheContext();

  return useMemo(() => {
    if (hasToken === true) return true;
    if (hasToken === false) return false;

    const token = getAuthToken();
    return Boolean(token && !isTokenExpired(token));
  }, [hasToken]);
}

export default useIsLoggedIn;
