"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type ClientPortalProps = {
  children: ReactNode;
  containerId?: string;
};

export default function ClientPortal({
  children,
  containerId = "pcinbox-portal-root",
}: ClientPortalProps) {
  const [mounted, setMounted] = useState(false);
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setMounted(true);

    let node = document.getElementById(containerId);
    if (!node) {
      node = document.createElement("div");
      node.id = containerId;
      document.body.appendChild(node);
    }

    setContainer(node);
  }, [containerId]);

  if (!mounted || !container) return null;

  return createPortal(children, container);
}
