"use client";

import { useEffect, useRef } from "react";
import { useTheContext } from "@/app/services/globalContext";
import {
  clearAuthSession,
  getAuthUserId,
} from "@/app/utils/authStorage";

const ACTIVITY_KEY = "pcinbox_last_activity";
/** 30 min sin interacción → cierra sesión (mitiga PC abandonada / malware oportunista). */
const IDLE_MS = 30 * 60 * 1000;
const CHECK_EVERY_MS = 60 * 1000;

function touchActivity() {
  try {
    sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

/**
 * Si hay sesión y el tab queda idle mucho tiempo, limpia cookies BFF + perfil.
 * No evita phishing/malware, pero reduce ventana de abuso de sesión.
 */
export default function SessionIdleGuard() {
  const { hasToken, setHasToken, setDataModal } = useTheContext();
  const armedRef = useRef(false);

  useEffect(() => {
    if (!hasToken && !getAuthUserId()) {
      armedRef.current = false;
      return;
    }

    armedRef.current = true;
    touchActivity();

    const onActivity = () => touchActivity();
    const events = ["click", "keydown", "mousemove", "scroll", "touchstart"] as const;
    for (const ev of events) {
      window.addEventListener(ev, onActivity, { passive: true });
    }

    const timer = window.setInterval(() => {
      if (!armedRef.current) return;
      try {
        const raw = sessionStorage.getItem(ACTIVITY_KEY);
        const last = raw ? Number(raw) : Date.now();
        if (Date.now() - last < IDLE_MS) return;
      } catch {
        return;
      }

      clearAuthSession();
      setHasToken(false);
      setDataModal({
        isOpen: true,
        type: "info",
        title: "Sesión cerrada por inactividad",
        message:
          "Por seguridad cerramos tu sesión tras un tiempo sin actividad. Vuelve a iniciar sesión.",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: async () =>
          setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    }, CHECK_EVERY_MS);

    return () => {
      window.clearInterval(timer);
      for (const ev of events) {
        window.removeEventListener(ev, onActivity);
      }
    };
  }, [hasToken, setHasToken, setDataModal]);

  return null;
}
