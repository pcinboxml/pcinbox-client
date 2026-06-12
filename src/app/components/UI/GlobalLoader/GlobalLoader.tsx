"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTheContext } from "@/app/services/globalContext";
import "./GlobalLoader.css";

// ─── Lógica interna (necesita Suspense por useSearchParams) ──────────────────
function GlobalLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { httpLoadingCount, setHttpLoadingCount } = useTheContext();

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completing, setCompleting] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Distingue si la barra fue iniciada por navegación o por HTTP
  const navPendingRef = useRef(false);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const clearTimers = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  const startProgress = () => {
    clearTimers();
    setCompleting(false);
    setProgress(0);
    setVisible(true);

    let current = 0;
    intervalRef.current = setInterval(() => {
      current += Math.random() * 12 + 3;
      if (current >= 85) {
        current = 85;
        clearInterval(intervalRef.current!);
      }
      setProgress(current);
    }, 150);
  };

  const finishProgress = () => {
    clearTimers();
    setProgress(100);
    setCompleting(true);

    timerRef.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
      setCompleting(false);
    }, 400);
  };

  // ── Detector de cambio de ruta (después del cambio real) ───────────────────
  const prevRoute = useRef<string | null>(null);

  useEffect(() => {
    const currentRoute = pathname + searchParams.toString();

    if (prevRoute.current === null) {
      prevRoute.current = currentRoute;
      return;
    }

    if (prevRoute.current !== currentRoute) {
      prevRoute.current = currentRoute;

      // Si había una navegación pendiente → limpiar contador y cerrar barra
      if (navPendingRef.current) {
        navPendingRef.current = false;
        // Decrementar el contador que onRouterLink incrementó
        setHttpLoadingCount((prev) => Math.max(0, prev - 1));
      }

      finishProgress();
    }
  }, [pathname, searchParams]);

  // ── Reaccionar al contador global (HTTP + navegación programática) ──────────
  useEffect(() => {
    if (httpLoadingCount > 0) {
      // Marcar si viene de navegación (onRouterLink lo incrementa)
      // Usamos una heurística: si pathname no cambió todavía, es navegación
      navPendingRef.current = true;
      startProgress();
    } else {
      // Solo cerrar si la barra está activa y NO hay navegación pendiente
      if (visible && !navPendingRef.current) {
        finishProgress();
      }
    }
  }, [httpLoadingCount]);

  // Limpiar timers al desmontar
  useEffect(() => () => clearTimers(), []);

  if (!visible) return null;

  return (
    <div
      className={`global-loader-bar${completing ? " global-loader-bar--done" : ""}`}
      style={{ width: `${progress}%` }}
      role="progressbar"
      aria-label="Cargando..."
      aria-hidden="true"
    />
  );
}

// ─── Export público — ya incluye Suspense para Next.js App Router ─────────────
export default function GlobalLoader() {
  return (
    <Suspense fallback={null}>
      <GlobalLoaderInner />
    </Suspense>
  );
}
