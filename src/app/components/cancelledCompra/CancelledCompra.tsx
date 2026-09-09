"use client";

import { useState } from "react";
import { getHoursRemainingToCancel } from "@/app/utils/orderCancellationWindow";
import { HistoryComprasI } from "@/app/interfaces/compras/historyCompras.interface";
import "./cancelledCompra.css";

const CancelledCompra = ({
  historyCompra,
  onCancel,
  onConfirm,
}: {
  historyCompra?: HistoryComprasI;
  onCancel: () => void;
  onConfirm: (cancelReason: string) => void | Promise<void>;
}) => {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const hoursRemaining = getHoursRemainingToCancel(historyCompra);

  const handleConfirm = async () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Escribe el motivo de la cancelación.");
      return;
    }
    setLoading(true);
    try {
      await onConfirm(trimmed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cancel-compra-modal app-modal-split">
      <div className="app-modal-scroll cancel-compra-modal__body">
        <p className="cancel-compra-modal__question">
          ¿Seguro que deseas cancelar la compra{" "}
          <strong>#{historyCompra?.idOrder}</strong>?
        </p>

        {hoursRemaining != null && hoursRemaining > 0 ? (
          <p className="cancel-compra-modal__hint">
            Tienes {hoursRemaining} hora{hoursRemaining === 1 ? "" : "s"} para
            cancelar esta compra (24 h desde el pago; si el plazo cae en fin de
            semana o día festivo nacional, se extiende al siguiente día hábil).
          </p>
        ) : null}

        <label className="cancel-compra-modal__label" htmlFor="cancel-reason">
          Motivo de la cancelación
        </label>
        <textarea
          id="cancel-reason"
          className={`cancel-compra-modal__textarea${error ? " is-invalid" : ""}`}
          rows={4}
          placeholder="Cuéntanos por qué cancelas esta compra..."
          value={reason}
          disabled={loading}
          onChange={(event) => {
            setReason(event.target.value);
            if (event.target.value.trim()) setError("");
          }}
        />
        {error ? <p className="cancel-compra-modal__error">{error}</p> : null}
      </div>

      <div className="cancel-compra-modal__actions">
        <button
          type="button"
          className="cancel-compra-modal__btn cancel-compra-modal__btn--secondary"
          disabled={loading}
          onClick={onCancel}
        >
          Cerrar
        </button>
        <button
          type="button"
          className="cancel-compra-modal__btn cancel-compra-modal__btn--danger"
          disabled={loading || !reason.trim()}
          onClick={() => void handleConfirm()}
        >
          {loading ? "Cancelando..." : "Cancelar compra"}
        </button>
      </div>
    </div>
  );
};

export default CancelledCompra;
