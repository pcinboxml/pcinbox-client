"use client";

import { getHoursRemainingToCancel } from "@/app/utils/orderCancellationWindow";
import { HistoryComprasI } from "@/app/interfaces/compras/historyCompras.interface";
import "./cancelledCompra.css";

const CancelledCompra = ({
  historyCompra,
}: {
  historyCompra?: HistoryComprasI;
}) => {
  const hoursRemaining = getHoursRemainingToCancel(historyCompra);

  return (
    <div className="cancel-compra-modal">
      <p className="cancel-compra-modal__question">
        ¿Seguro que deseas cancelar la compra{" "}
        <strong>#{historyCompra?.idOrder}</strong>?
      </p>

      {hoursRemaining != null && hoursRemaining > 0 ? (
        <p className="cancel-compra-modal__hint">
          Tienes {hoursRemaining} hora{hoursRemaining === 1 ? "" : "s"} para
          cancelar esta compra desde la fecha de tu pedido.
        </p>
      ) : null}
    </div>
  );
};

export default CancelledCompra;
