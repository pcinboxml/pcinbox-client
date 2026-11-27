"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import {
  clearAuthSession,
  getAuthToken,
  getAuthUserId,
} from "../utils/authStorage";
import { hydrateAuthFromCookie } from "../utils/hydrateAuthFromCookie";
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

/**
 * Protege páginas de cuenta: valida sesión (cookie + memoria) y muestra modal si falta.
 */
export function useAuthGuard(options: UseAuthGuardOptions = {}) {
  const { required = true } = options;
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const { hasToken, setDataModal, setHasToken } = useTheContext();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const guestPromptedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      // Cookie-only (QA/PROD *.pcinbox.com.mx) o Bearer en memoria (local).
      if (getAuthToken() || getAuthUserId()) {
        guestPromptedRef.current = false;
        resetSessionExpiredGuard();
        if (!cancelled) {
          setHasToken(true);
          setIsAuthenticated(true);
          closeAuthModal(setDataModal);
        }
        return;
      }

      // Contexto aún no resuelto / F5.
      if (hasToken === null || hasToken === true) {
        const ok = await hydrateAuthFromCookie();
        if (cancelled) return;
        if (ok) {
          guestPromptedRef.current = false;
          resetSessionExpiredGuard();
          setHasToken(true);
          setIsAuthenticated(true);
          closeAuthModal(setDataModal);
          return;
        }
        if (hasToken === null) {
          setIsAuthenticated(null);
          return;
        }
      }

      if (cancelled) return;

      // Sesión perdida / expirada (cookie inválida).
      const hadHint = Boolean(getAuthUserId());
      if (hadHint) {
        clearAuthSession();
      }

      setIsAuthenticated(false);
      setHasToken(false);

      if (!required || guestPromptedRef.current) return;

      guestPromptedRef.current = true;
      resetSessionExpiredGuard();

      if (hadHint) {
        openSessionExpiredModal(setDataModal, pathnameRef.current);
      } else {
        openAuthRequiredModal(setDataModal, pathnameRef.current);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [hasToken, required, setDataModal, setHasToken]);

  return { isAuthenticated };
}

export default useAuthGuard;
