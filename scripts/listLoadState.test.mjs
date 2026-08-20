/**
 * Unit smoke (Node test runner) — lista vacía ≠ error; gate de resumen.
 * Run: npm run test:unit
 */
import assert from "node:assert/strict";
import test from "node:test";

function isListLoadEmpty(state) {
  return (
    state.ready &&
    !state.loading &&
    !state.listError &&
    state.totalRows === 0
  );
}

function shouldShowListLoadError(state) {
  return state.ready && !state.loading && Boolean(state.listError);
}

function canConfirmCheckoutWithSummary(options) {
  return (
    !options.loadingSummary &&
    !options.summaryError &&
    options.hasSummary
  );
}

test("isListLoadEmpty: solo vacío real", () => {
  assert.equal(
    isListLoadEmpty({
      ready: true,
      loading: false,
      listError: "",
      totalRows: 0,
    }),
    true,
  );
  assert.equal(
    isListLoadEmpty({
      ready: true,
      loading: false,
      listError: "falló",
      totalRows: 0,
    }),
    false,
  );
});

test("shouldShowListLoadError", () => {
  assert.equal(
    shouldShowListLoadError({
      ready: true,
      loading: false,
      listError: "x",
      totalRows: 0,
    }),
    true,
  );
  assert.equal(
    shouldShowListLoadError({
      ready: true,
      loading: true,
      listError: "x",
      totalRows: 0,
    }),
    false,
  );
});

test("canConfirmCheckoutWithSummary", () => {
  assert.equal(
    canConfirmCheckoutWithSummary({
      loadingSummary: false,
      summaryError: "",
      hasSummary: true,
    }),
    true,
  );
  assert.equal(
    canConfirmCheckoutWithSummary({
      loadingSummary: false,
      summaryError: "err",
      hasSummary: false,
    }),
    false,
  );
});
