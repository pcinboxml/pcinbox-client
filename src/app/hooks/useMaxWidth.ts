"use client";

import { useEffect, useState } from "react";

/** `true` cuando `window.matchMedia('(max-width: px)')` coincide. */
export function useMaxWidth(px: number): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${px}px)`);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [px]);

  return matches;
}
