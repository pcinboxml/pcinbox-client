"use client";

import { Dispatch, SetStateAction } from "react";
import { clearAuthSession } from "./authStorage";
import { invalidateCheckoutDraftCache } from "./checkoutDraftCache";
import type { ModalData } from "../services/globalContext";
import { openSessionExpiredModal } from "./sessionExpiredModal";
import {
  isSessionExpiredHandled,
  markSessionExpiredHandled,
  resetSessionExpiredGuard,
} from "./sessionExpiredState";

export { resetSessionExpiredGuard, isSessionExpiredHandled };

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
  markSessionExpiredHandled();

  clearAuthSession();
  invalidateCheckoutDraftCache();
  setHasToken?.(false);

  if (showModal) {
    openSessionExpiredModal(setDataModal);
  }
}
