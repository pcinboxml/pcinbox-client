"use client";

import LoadingButtonContent from "@/app/components/loadingButtonContent/LoadingButtonContent";

type ImportQuoteBarProps = {
  quoteInput: string;
  onQuoteInputChange: (value: string) => void;
  onImport: () => void | Promise<void>;
  loading?: boolean;
  compact?: boolean;
  className?: string;
};

export default function ImportQuoteBar({
  quoteInput,
  onQuoteInputChange,
  onImport,
  loading = false,
  compact = false,
  className = "",
}: ImportQuoteBarProps) {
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
        <input
          id={compact ? "import-quote-input-modal" : "import-quote-input-page"}
          type="text"
          inputMode="text"
          autoComplete="off"
          placeholder="Ej. 1712345678901"
          value={quoteInput}
          disabled={loading}
          data-cy="import-quote-input"
          className="import-quote-bar__input"
          onChange={(event) => onQuoteInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void onImport();
            }
          }}
        />
        <button
          type="button"
          className="import-quote-bar__btn"
          disabled={loading}
          data-cy="import-quote-submit"
          onClick={() => void onImport()}
        >
          <LoadingButtonContent loading={loading} spinnerSize={16}>
            Importar
          </LoadingButtonContent>
        </button>
      </div>
      {!compact ? (
        <p className="import-quote-bar__hint">
          Si el carrito ya tiene productos, se adjuntarán (mismas líneas suman
          cantidades).
        </p>
      ) : null}
    </div>
  );
}
