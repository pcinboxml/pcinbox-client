"use client";

import { Dispatch, SetStateAction } from "react";
import { clearAuthSession, getAuthToken } from "./authStorage";
import { invalidateCheckoutDraftCache } from "./checkoutDraftCache";
import type { ModalData } from "../services/globalContext";
import { isJwtExpired } from "./jwt.utils";
import { openSessionExpiredModal, closeAuthModal } from "./sessionExpiredModal";
import {
  isSessionExpiredHandled,
  markSessionExpiredHandled,
  resetSessionExpiredGuard,
} from "./sessionExpiredState";

export { resetSessionExpiredGuard, isSessionExpiredHandled };

const AUTH_PUBLIC_ENDPOINTS = [
  "/user/login",
  "/user/register",
  "/user/forgotpassword",
  "/user/resetpassword",
  "/auth/",
] as const;

export function isAuthPublicEndpoint(endPoint: string): boolean {
  const normalized = endPoint.toLowerCase();
  return AUTH_PUBLIC_ENDPOINTS.some((path) => normalized.includes(path));
}

type HandleSessionExpiredOptions = {
  setDataModal: Dispatch<SetStateAction<ModalData>>;
  setHasToken?: Dispatch<SetStateAction<boolean | null>>;
  showModal?: boolean;
};

/** Una sola vez: limpia sesión, detiene peticiones autenticadas y muestra el modal. */
export function handleSessionExpired({
  setDataModal,
  setHasToken,
  showModal = true,
}: HandleSessionExpiredOptions) {
  if (isSessionExpiredHandled()) return;

  const token = getAuthToken();
  if (token && !isJwtExpired(token)) {
    resetSessionExpiredGuard();
    setHasToken?.(true);
    closeAuthModal(setDataModal);
    return;
  }

  markSessionExpiredHandled();

  clearAuthSession();
  invalidateCheckoutDraftCache();
  setHasToken?.(false);

  if (showModal) {
    openSessionExpiredModal(setDataModal);
  }
}
