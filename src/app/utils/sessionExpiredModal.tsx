"use client";

import { Dispatch, SetStateAction } from "react";
import SessionExpiredLoginPanel from "../components/modal/SessionExpiredLoginPanel";
import type { ModalData } from "../services/globalContext";
import { hasValidAuthSession } from "./authStorage";
import { removeQueuedBySource } from "./modalQueue";

export function getCurrentReturnPath(): string {
  if (typeof window === "undefined") return "/principal";
  const path = `${window.location.pathname}${window.location.search}`;
  return path && path !== "/" ? path : "/principal";
}

export function buildAbsoluteReturnUrl(path?: string): string {
  if (typeof window === "undefined") {
    return path?.startsWith("/") ? path : "/principal";
  }

  const target = path || getCurrentReturnPath();
  if (target.startsWith("http://") || target.startsWith("https://")) {
    return target;
  }

  return `${window.location.origin}${target.startsWith("/") ? target : `/${target}`}`;
}

/** Cierra modal de auth y limpia la cola para que no reaparezca tras login. */
export function closeAuthModal(
  setDataModal: Dispatch<SetStateAction<ModalData>>,
) {
  removeQueuedBySource("session-expired");
  setDataModal((prev) => {
    if (!prev.isOpen) return prev;
    const isAuthModal =
      prev.source === "session-expired" ||
      prev.title === "Inicia sesión" ||
      prev.title === "Sesión expirada";
    if (!isAuthModal) return prev;
    return { ...prev, isOpen: false, children: undefined };
  });
}

export function openAuthRequiredModal(
  setDataModal: Dispatch<SetStateAction<ModalData>>,
  returnUrl?: string,
) {
  if (hasValidAuthSession()) {
    closeAuthModal(setDataModal);
    return;
  }

  const redirectTo = returnUrl || getCurrentReturnPath();

  const closeModal = () => {
    setDataModal((prev) => ({
      ...prev,
      isOpen: false,
      children: undefined,
    }));
  };

  setDataModal((prev) => {
    if (
      prev.isOpen &&
      (prev.title === "Inicia sesión" || prev.title === "Sesión expirada")
    ) {
      return prev;
    }

    return {
      isOpen: true,
      type: "info",
      title: "Inicia sesión",
      message: "Necesitas una cuenta para continuar con esta acción.",
      showActions: false,
      source: "session-expired",
      children: (
        <SessionExpiredLoginPanel returnUrl={redirectTo} onClose={closeModal} />
      ),
      onClose: closeModal,
      onConfirm: closeModal,
    };
  });
}

export function openSessionExpiredModal(
  setDataModal: Dispatch<SetStateAction<ModalData>>,
  returnUrl?: string,
) {
  if (hasValidAuthSession()) {
    closeAuthModal(setDataModal);
    return;
  }

  const redirectTo = returnUrl || getCurrentReturnPath();

  const closeModal = () => {
    setDataModal((prev) => ({
      ...prev,
      isOpen: false,
      children: undefined,
    }));
  };

  setDataModal((prev) => {
    if (prev.isOpen && prev.title === "Sesión expirada") {
      return prev;
    }

    return {
      isOpen: true,
      type: "info",
      title: "Sesión expirada",
      message:
        "Tu sesión expiró. Inicia sesión para continuar en esta página.",
      showActions: false,
      source: "session-expired",
      children: (
        <SessionExpiredLoginPanel
          returnUrl={redirectTo}
          onClose={closeModal}
        />
      ),
      onClose: closeModal,
      onConfirm: closeModal,
    };
  });
}
