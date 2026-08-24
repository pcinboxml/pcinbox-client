"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import { isTokenExpired } from "../utils/authToken";
import { clearAuthSession, getAuthToken } from "../utils/authStorage";
import {
  openAuthRequiredModal,
  openSessionExpiredModal,
} from "../utils/sessionExpiredModal";
import { resetSessionExpiredGuard } from "../utils/sessionExpiredState";

type UseAuthGuardOptions = {
  /** Si false, no muestra modal; solo expone isAuthenticated (p. ej. carrito invitado). */
  required?: boolean;
};

/**
 * Protege páginas de cuenta: valida token y muestra modal si falta sesión o expiró.
 */
export function useAuthGuard(options: UseAuthGuardOptions = {}) {
  const { required = true } = options;
  const pathname = usePathname();
  const { hasToken, setDataModal, setHasToken } = useTheContext();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const authPromptShownRef = useRef(false);

  useEffect(() => {
    const token = getAuthToken();

    if (!token) {
      setIsAuthenticated(false);
      setHasToken(false);
      if (required && !authPromptShownRef.current) {
        authPromptShownRef.current = true;
        resetSessionExpiredGuard();
        openAuthRequiredModal(setDataModal, pathname);
      }
      return;
    }

    if (isTokenExpired(token)) {
      clearAuthSession();
      setHasToken(false);
      setIsAuthenticated(false);
      if (required && !authPromptShownRef.current) {
        authPromptShownRef.current = true;
        openSessionExpiredModal(setDataModal, pathname);
      }
      return;
    }

    authPromptShownRef.current = false;
    resetSessionExpiredGuard();
    setHasToken(true);
    setIsAuthenticated(true);
  }, [hasToken, pathname, required, setDataModal, setHasToken]);

  return { isAuthenticated };
}

export default useAuthGuard;
