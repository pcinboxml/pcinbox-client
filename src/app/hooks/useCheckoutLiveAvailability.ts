"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useTheContext } from "../services/globalContext";
import useCheckoutAvailability from "./useCheckoutAvailability";

const CHECKOUT_PATHS = [
  "/confirma-productos",
  "/opciones-entrega",
  "/forma-de-pago",
  "/resumen",
];

function isCheckoutPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return CHECKOUT_PATHS.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Avisa en modal cuando, estando en checkout, un producto pierde stock
 * en la sucursal elegida o la cantidad supera lo disponible.
 */
export default function useCheckoutLiveAvailability() {
  const pathname = usePathname();
  const { setDataModal } = useTheContext();
  const { canPay, alertMessage, signature } = useCheckoutAvailability();
  const prevCanPayRef = useRef<boolean | null>(null);
  const lastNotifiedSignatureRef = useRef<string>("");

  useEffect(() => {
    if (!isCheckoutPath(pathname)) {
      prevCanPayRef.current = null;
      lastNotifiedSignatureRef.current = "";
      return;
    }

    if (prevCanPayRef.current === null) {
      prevCanPayRef.current = canPay;
      return;
    }

    const becameBlocked = prevCanPayRef.current && !canPay;
    const shouldNotify =
      becameBlocked &&
      Boolean(alertMessage) &&
      lastNotifiedSignatureRef.current !== signature;

    if (shouldNotify && alertMessage) {
      lastNotifiedSignatureRef.current = signature;
      setDataModal({
        isOpen: true,
        type: "warning",
        title: "Disponibilidad actualizada",
        message: alertMessage,
        showActions: true,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    }

    prevCanPayRef.current = canPay;
  }, [pathname, canPay, alertMessage, signature, setDataModal]);
}
