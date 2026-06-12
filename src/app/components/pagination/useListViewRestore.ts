"use client";

import { useEffect, useRef } from "react";
import {
  restoreListViewScroll,
  saveListViewScroll,
} from "./listViewSession";

export function useListViewRestore(sessionKey: string, ready: boolean) {
  const scrollRestoredRef = useRef(false);

  useEffect(() => {
    return () => {
      saveListViewScroll(sessionKey);
    };
  }, [sessionKey]);

  useEffect(() => {
    if (!ready || scrollRestoredRef.current) return;
    scrollRestoredRef.current = true;
    requestAnimationFrame(() => restoreListViewScroll(sessionKey));
  }, [sessionKey, ready]);
}
