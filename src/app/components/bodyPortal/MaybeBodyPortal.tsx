"use client";

import type { ReactNode } from "react";
import BodyPortal from "./BodyPortal";

/** Si `enabled`, renderiza en `document.body`; si no, en el árbol normal. */
export default function MaybeBodyPortal({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  if (enabled) return <BodyPortal>{children}</BodyPortal>;
  return <>{children}</>;
}
