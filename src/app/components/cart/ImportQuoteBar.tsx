"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import LoadingButtonContent from "@/app/components/loadingButtonContent/LoadingButtonContent";
import type {
  ImportQuoteAlert,
  ImportQuoteResultData,
} from "@/app/hooks/useImportQuoteToCart";
import { useTheContext } from "@/app/services/globalContext";

type ImportQuoteBarProps = {
  quoteInput: string;
  onQuoteInputChange: (value: string) => void;
  onImport: () => void | Promise<void>;
  loading?: boolean;
  compact?: boolean;
  className?: string;
  alert?: ImportQuoteAlert | null;
  onDismissAlert?: () => void;
  pendingMerge?: boolean;
  onConfirmMerge?: () => void | Promise<void>;
  onCancelMerge?: () => void;
};

type DetailSection = { title: string; items: string[] };

function getDetailSections(data: ImportQuoteResultData): DetailSection[] {
  return [
    { title: "Inactivos (no importados)", items: data.skipped.inactive },
    { title: "Sin stock (no importados)", items: data.skipped.noStock },
    { title: "Fuera de catálogo", items: data.skipped.missing },
    { title: "Bodega / sucursal", items: data.skipped.branch },
    { title: "Cantidad ajustada por stock", items: data.adjusted },
  ].filter((section) => section.items.length > 0);
}

function buildDetailSummary(sections: DetailSection[]): string {
  return sections
    .map((section) => {
      const n = section.items.length;
      if (section.title.startsWith("Inactivos")) {
        return `${n} inactivo${n === 1 ? "" : "s"}`;
      }
      if (section.title.startsWith("Sin stock")) {
        return `${n} sin stock`;
      }
      if (section.title.startsWith("Fuera")) {
        return `${n} fuera de catálogo`;
      }
      if (section.title.startsWith("Bodega")) {
        return `${n} con aviso de bodega`;
      }
      if (section.title.startsWith("Cantidad")) {
        return `${n} cantidad${n === 1 ? "" : "es"} ajustada${n === 1 ? "" : "s"}`;
      }
      return `${n} aviso${n === 1 ? "" : "s"}`;
    })
    .join(" · ");
}

function WarningSections({ sections }: { sections: DetailSection[] }) {
  if (sections.length === 0) return null;

  return (
    <div className="import-quote-alert__sections import-quote-alert__sections--modal">
      {sections.map((section) => (
        <div key={section.title} className="import-quote-alert__section">
          <p className="import-quote-alert__section-title">{section.title}</p>
          <ul className="import-quote-alert__list">
            {section.items.map((item) => (
              <li key={`${section.title}-${item}`}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function ImportQuoteBar({
  quoteInput,
  onQuoteInputChange,
  onImport,
  loading = false,
  compact = false,
  className = "",
  alert = null,
  onDismissAlert,
  pendingMerge = false,
  onConfirmMerge,
  onCancelMerge,
}: ImportQuoteBarProps) {
  const { setDataModal } = useTheContext();

  const detailSections = useMemo(
    () => (alert?.data ? getDetailSections(alert.data) : []),
    [alert],
  );
  const detailSummary = useMemo(
    () => (detailSections.length ? buildDetailSummary(detailSections) : ""),
    [detailSections],
  );
  const hasModalDetail = detailSections.length > 0;

  const openDetailModal = () => {
    if (!alert || !hasModalDetail) return;

    const closeDetail = () => {
      setDataModal((prev) => ({
        ...prev,
        isOpen: false,
        children: undefined,
        confirmLoading: false,
      }));
    };

    setDataModal({
      isOpen: true,
      type: alert.type === "info" ? "info" : alert.type,
      title: alert.title,
      message: alert.message,
      showActions: true,
      confirmLabel: "Aceptar",
      cancelLabel: "",
      children: <WarningSections sections={detailSections} />,
      onClose: closeDetail,
      onConfirm: closeDetail,
    });
  };

  return (
    <div
      className={`import-quote-bar ${compact ? "import-quote-bar--compact" : ""} ${className}`.trim()}
      data-cy="import-quote-bar"
    >
      <label
        className="import-quote-bar__label"
        htmlFor={compact ? "import-quote-input-modal" : "import-quote-input-page"}
      >
        Número de cotización
      </label>
      <div className="import-quote-bar__row">
        <div
          className={`import-quote-bar__input-wrap${
            quoteInput.trim() ? " import-quote-bar__input-wrap--has-clear" : ""
          }`}
        >
          <input
            id={compact ? "import-quote-input-modal" : "import-quote-input-page"}
            type="text"
            inputMode="text"
            autoComplete="off"
            placeholder="Ej. 1712345678901"
            value={quoteInput}
            disabled={loading || pendingMerge}
            data-cy="import-quote-input"
            className="import-quote-bar__input"
            onChange={(event) => onQuoteInputChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !pendingMerge) {
                event.preventDefault();
                void onImport();
              }
            }}
          />
          {quoteInput.trim() ? (
            <button
              type="button"
              className="import-quote-bar__clear"
              disabled={loading || pendingMerge}
              aria-label="Borrar número de cotización"
              data-cy="import-quote-clear"
              onClick={() => onQuoteInputChange("")}
            >
              <X size={compact ? 14 : 16} strokeWidth={2.25} />
            </button>
          ) : null}
        </div>
        <button
          type="button"
          className="import-quote-bar__btn"
          disabled={loading || pendingMerge}
          data-cy="import-quote-submit"
          onClick={() => void onImport()}
        >
          <LoadingButtonContent loading={loading && !pendingMerge} spinnerSize={16}>
            Importar
          </LoadingButtonContent>
        </button>
      </div>
      {!compact && !alert ? (
        <p className="import-quote-bar__hint">
          Si el carrito ya tiene productos, se adjuntarán (mismas líneas suman
          cantidades).
        </p>
      ) : null}

      {alert ? (
        <div
          className={`import-quote-alert import-quote-alert--${alert.type}`}
          role="alert"
          data-cy="import-quote-alert"
        >
          <div className="import-quote-alert__header">
            <p className="import-quote-alert__title">{alert.title}</p>
            {onDismissAlert && !pendingMerge ? (
              <button
                type="button"
                className="import-quote-alert__dismiss"
                aria-label="Cerrar aviso"
                onClick={onDismissAlert}
              >
                ×
              </button>
            ) : null}
          </div>
          <p className="import-quote-alert__message">{alert.message}</p>
          {hasModalDetail ? (
            <>
              {detailSummary ? (
                <p className="import-quote-alert__summary">{detailSummary}</p>
              ) : null}
              <button
                type="button"
                className="import-quote-alert__detail-link"
                data-cy="import-quote-view-detail"
                onClick={openDetailModal}
              >
                Ver detalle
              </button>
            </>
          ) : null}
          {pendingMerge ? (
            <div className="import-quote-alert__actions">
              <button
                type="button"
                className="import-quote-alert__btn import-quote-alert__btn--ghost"
                disabled={loading}
                data-cy="import-quote-merge-cancel"
                onClick={onCancelMerge}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="import-quote-alert__btn import-quote-alert__btn--confirm"
                disabled={loading}
                data-cy="import-quote-merge-confirm"
                onClick={() => void onConfirmMerge?.()}
              >
                <LoadingButtonContent loading={loading} spinnerSize={16}>
                  Adjuntar
                </LoadingButtonContent>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
