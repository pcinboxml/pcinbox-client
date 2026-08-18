"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTheContext } from "@/app/services/globalContext";
import {
  beginNavigationLoader,
  consumeNavigationLoaderBump,
  resetNavigationLoaderBumps,
} from "./navigationLoader";
import "./GlobalLoader.css";

const STUCK_TIMEOUT_MS = 12000;

function GlobalLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { httpLoadingCount, setHttpLoadingCount } = useTheContext();

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completing, setCompleting] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stuckTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevRouteRef = useRef<string | null>(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (stuckTimeoutRef.current) clearTimeout(stuckTimeoutRef.current);
    timerRef.current = null;
    intervalRef.current = null;
    stuckTimeoutRef.current = null;
  }, []);

  const finishProgress = useCallback(() => {
    clearTimers();
    setProgress(100);
    setCompleting(true);

    timerRef.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
      setCompleting(false);
    }, 350);
  }, [clearTimers]);

  const startProgress = useCallback(() => {
    clearTimers();
    setCompleting(false);
    setProgress((prev) => (prev > 0 && prev < 85 ? prev : 0));
    setVisible(true);

    let current = 0;
    intervalRef.current = setInterval(() => {
      current += Math.random() * 10 + 4;
      if (current >= 85) {
        current = 85;
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setProgress(current);
    }, 120);

    stuckTimeoutRef.current = setTimeout(() => {
      resetNavigationLoaderBumps();
      setHttpLoadingCount(0);
      finishProgress();
    }, STUCK_TIMEOUT_MS);
  }, [clearTimers, finishProgress, setHttpLoadingCount]);

  useEffect(() => {
    const currentRoute = `${pathname}?${searchParams.toString()}`;

    if (prevRouteRef.current === null) {
      prevRouteRef.current = currentRoute;
      return;
    }

    if (prevRouteRef.current !== currentRoute) {
      prevRouteRef.current = currentRoute;

      if (consumeNavigationLoaderBump()) {
        setHttpLoadingCount((prev) => Math.max(0, prev - 1));
      }
    }
  }, [pathname, searchParams, setHttpLoadingCount]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("javascript:")
      ) {
        return;
      }

      let url: URL;
      try {
        url = new URL(href, window.location.origin);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;

      const nextPath = `${url.pathname}${url.search}`;
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (nextPath === currentPath) return;

      if (beginNavigationLoader()) {
        setHttpLoadingCount((count) => count + 1);
      }
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [setHttpLoadingCount]);

  useEffect(() => {
    if (httpLoadingCount > 0) {
      if (!visible) startProgress();
      return;
    }

    if (visible) {
      finishProgress();
    }
  }, [httpLoadingCount, visible, startProgress, finishProgress]);

  useEffect(() => {
    if (!visible) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [visible]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  if (!visible) return null;

  return (
    <>
      <div
        className={`global-loader-bar${completing ? " global-loader-bar--done" : ""}`}
        style={{ width: `${progress}%` }}
        role="progressbar"
        aria-label="Cargando..."
        aria-hidden="true"
      />
      <div
        style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "transparent",
          zIndex: 999999,
          cursor: "wait",
        }}
      />
    </>
  );
}

export default function GlobalLoader() {
  return (
    <Suspense fallback={null}>
      <GlobalLoaderInner />
    </Suspense>
  );
}
