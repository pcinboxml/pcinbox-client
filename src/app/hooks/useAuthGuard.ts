"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import { isTokenExpired } from "../utils/authToken";
import {
  clearAuthSession,
  getAuthToken,
  hasValidAuthSession,
} from "../utils/authStorage";
import {
  closeAuthModal,
  openAuthRequiredModal,
  openSessionExpiredModal,
} from "../utils/sessionExpiredModal";
import { resetSessionExpiredGuard } from "../utils/sessionExpiredState";

type UseAuthGuardOptions = {
  /** Si false, no muestra modal; solo expone isAuthenticated (p. ej. carrito invitado). */
  required?: boolean;
};

function readInitialAuthState(): boolean | null {
  if (typeof window === "undefined") return null;
  // Token válido en localStorage → autenticado de inmediato.
  if (hasValidAuthSession()) return true;
  // Sin token claro: esperar a que el contexto (navbar) termine de resolver.
  return null;
}

/**
 * Protege páginas de cuenta: valida token y muestra modal si falta sesión o expiró.
 * isAuthenticated === null mientras se resuelve la sesión (hasToken aún null).
 */
export function useAuthGuard(options: UseAuthGuardOptions = {}) {
  const { required = true } = options;
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const { hasToken, setDataModal, setHasToken } = useTheContext();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(
    readInitialAuthState,
  );
  const guestPromptedRef = useRef(false);

  useEffect(() => {
    const token = getAuthToken();
    const expired = Boolean(token && isTokenExpired(token));

    if (token && !expired) {
      guestPromptedRef.current = false;
      resetSessionExpiredGuard();
      setHasToken(true);
      setIsAuthenticated(true);
      closeAuthModal(setDataModal);
      return;
    }

    // Contexto aún no resuelto (navbar / NextAuth): no marcar invitado ni abrir modal.
    if (hasToken === null) {
      setIsAuthenticated(null);
      return;
    }

    if (expired) {
      clearAuthSession();
    }

    setIsAuthenticated(false);
    setHasToken(false);

    if (!required || guestPromptedRef.current) return;

    guestPromptedRef.current = true;
    resetSessionExpiredGuard();

    if (expired) {
      openSessionExpiredModal(setDataModal, pathnameRef.current);
    } else {
      openAuthRequiredModal(setDataModal, pathnameRef.current);
    }
  }, [hasToken, required, setDataModal, setHasToken]);

  return { isAuthenticated };
}

export default useAuthGuard;
