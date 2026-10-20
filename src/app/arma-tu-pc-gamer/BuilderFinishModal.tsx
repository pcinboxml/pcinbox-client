import styles from "./[nivel]/pc-build.module.css";

type Props = {
  busy: boolean;
  onCart: () => void;
  onQuote: () => void;
  onBuyParts: () => void;
  onBuyAssembled: () => void;
};

export default function BuilderFinishModal({
  busy,
  onCart,
  onQuote,
  onBuyParts,
  onBuyAssembled,
}: Props) {
  return (
    <div className={styles.finishOptions}>
      <p>
        Si la misma pieza ya está en la misma bodega, se suma la cantidad. El
        precio unitario no cambia y el subtotal es precio por cantidad. Si esa
        bodega no tiene más stock, se queda en el máximo. Comprar conserva lo
        que ya estaba en el carrito.
      </p>
      <button type="button" disabled={busy} onClick={onCart}>
        Agregar al carrito
      </button>
      <button type="button" disabled={busy} onClick={onQuote}>
        Generar cotización
      </button>
      <button type="button" disabled={busy} onClick={onBuyParts}>
        Comprar las piezas
      </button>
      <button type="button" disabled={busy} onClick={onBuyAssembled}>
        Comprar con ensamble
      </button>
    </div>
  );
}
