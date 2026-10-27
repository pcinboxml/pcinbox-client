import { useEffect, useRef, useState } from "react";
import { MdAutorenew } from "react-icons/md";
import styles from "./[nivel]/pc-build.module.css";

type Props = {
  onCart: () => Promise<boolean>;
  onQuote: () => void | Promise<void>;
};

function BusyLabel({ label }: { label: string }) {
  return (
    <span className={styles.busy}>
      <MdAutorenew className={styles.spin} size={18} aria-hidden />
      {label}
    </span>
  );
}

export default function BuilderFinishModal({ onCart, onQuote }: Props) {
  const [pending, setPending] = useState<"cart" | "quote" | null>(null);
  const pendingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const stopPending = () => {
    pendingRef.current = false;
    if (mountedRef.current) setPending(null);
  };

  const runCart = async () => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending("cart");
    try {
      await onCart();
    } finally {
      stopPending();
    }
  };

  const runQuote = async () => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending("quote");
    try {
      await onQuote();
    } finally {
      stopPending();
    }
  };

  return (
    <div className={styles.finishOptions}>
      <p>
        Si la misma pieza ya está en la misma bodega, se suma la cantidad. El
        precio unitario no cambia y el subtotal es precio por cantidad. Si esa
        bodega no tiene más stock, se queda en el máximo.
      </p>
      <button
        type="button"
        disabled={pending !== null}
        aria-busy={pending === "cart"}
        onClick={() => void runCart()}
      >
        {pending === "cart" ? <BusyLabel label="Agregando..." /> : "Agregar al carrito"}
      </button>
      <button
        type="button"
        disabled={pending !== null}
        aria-busy={pending === "quote"}
        onClick={runQuote}
      >
        {pending === "quote" ? <BusyLabel label="Generando..." /> : "Generar cotización"}
      </button>
    </div>
  );
}
