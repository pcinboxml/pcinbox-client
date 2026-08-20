/**
 * Reglas compartidas: lista vacía ≠ fallo de carga.
 * Usado por carrito/favoritos y por smoke tests.
 */

export type ListLoadSnapshot = {
  ready: boolean;
  loading: boolean;
  listError: string;
  totalRows: number;
};

export function isListLoadEmpty(state: ListLoadSnapshot): boolean {
  return (
    state.ready &&
    !state.loading &&
    !state.listError &&
    state.totalRows === 0
  );
}

export function shouldShowListLoadError(state: ListLoadSnapshot): boolean {
  return state.ready && !state.loading && Boolean(state.listError);
}

export function canConfirmCheckoutWithSummary(options: {
  loadingSummary: boolean;
  summaryError: string;
  hasSummary: boolean;
}): boolean {
  return (
    !options.loadingSummary &&
    !options.summaryError &&
    options.hasSummary
  );
}
