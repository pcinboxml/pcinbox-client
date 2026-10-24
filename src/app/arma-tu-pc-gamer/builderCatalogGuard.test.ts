import assert from "node:assert/strict";
import test from "node:test";
import {
  CatalogAbortedError,
  CatalogBusyError,
  configureBuilderCatalogGuard,
  resetBuilderCatalogGuard,
  shareBuilderQuery,
} from "./builderCatalogGuard";

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test("la misma consulta se calcula una vez y luego sale de memoria", async () => {
  resetBuilderCatalogGuard();
  let calls = 0;
  const first = await shareBuilderQuery({
    key: "10|ryzen",
    ip: "a",
    compute: async () => {
      calls += 1;
      return "ryzen";
    },
  });
  const second = await shareBuilderQuery({
    key: "10|ryzen",
    ip: "b",
    compute: async () => {
      calls += 1;
      return "otra";
    },
  });
  assert.equal(first, "ryzen");
  assert.equal(second, "ryzen");
  assert.equal(calls, 1);
});

test("consultas iguales en vuelo comparten el mismo cálculo", async () => {
  resetBuilderCatalogGuard();
  const gate = deferred<string>();
  let calls = 0;
  const run = () =>
    shareBuilderQuery({
      key: "10|am5",
      ip: "a",
      compute: () => {
        calls += 1;
        return gate.promise;
      },
    });
  const pending = Promise.all([run(), run(), run()]);
  gate.resolve("am5");
  assert.deepEqual(await pending, ["am5", "am5", "am5"]);
  assert.equal(calls, 1);
});

test("un cálculo viejo no borra el catálogo nuevo", async () => {
  resetBuilderCatalogGuard();
  const gate = deferred<string>();
  const stale = shareBuilderQuery({
    key: "10|lento",
    ip: "a",
    compute: () => gate.promise,
  });
  const fresh = await shareBuilderQuery({
    key: "11|nuevo",
    ip: "b",
    compute: async () => "nuevo",
  });
  gate.resolve("viejo");
  assert.equal(await stale, "viejo");
  const again = await shareBuilderQuery({
    key: "11|nuevo",
    ip: "c",
    compute: async () => "recalculado",
  });
  assert.equal(fresh, "nuevo");
  assert.equal(again, "nuevo");
});

test("un catálogo nuevo vuelve a calcular", async () => {
  resetBuilderCatalogGuard();
  let calls = 0;
  await shareBuilderQuery({
    key: "10|base",
    ip: "a",
    compute: async () => {
      calls += 1;
      return 1;
    },
  });
  const next = await shareBuilderQuery({
    key: "11|base",
    ip: "a",
    compute: async () => {
      calls += 1;
      return 2;
    },
  });
  assert.equal(next, 2);
  assert.equal(calls, 2);
});

test("la fila corta rechaza el exceso", async () => {
  resetBuilderCatalogGuard();
  configureBuilderCatalogGuard({ maxActive: 1, maxQueue: 1 });
  const gate = deferred<string>();
  const running = shareBuilderQuery({
    key: "10|uno",
    ip: "a",
    compute: () => gate.promise,
  });
  const waiting = shareBuilderQuery({
    key: "10|dos",
    ip: "a",
    compute: async () => "dos",
  });
  await assert.rejects(
    shareBuilderQuery({
      key: "10|tres",
      ip: "a",
      compute: async () => "tres",
    }),
    CatalogBusyError,
  );
  gate.resolve("uno");
  assert.equal(await running, "uno");
  assert.equal(await waiting, "dos");
});

test("una consulta cancelada en la fila no se calcula", async () => {
  resetBuilderCatalogGuard();
  configureBuilderCatalogGuard({ maxActive: 1, maxQueue: 2 });
  const gate = deferred<string>();
  const running = shareBuilderQuery({
    key: "10|uno",
    ip: "a",
    compute: () => gate.promise,
  });
  const controller = new AbortController();
  const cancelled = shareBuilderQuery({
    key: "10|cuatro",
    ip: "b",
    signal: controller.signal,
    compute: async () => "cuatro",
  });
  controller.abort();
  await assert.rejects(cancelled, CatalogAbortedError);
  gate.resolve("uno");
  assert.equal(await running, "uno");
});

test("un origen no puede lanzar recorridos sin límite", async () => {
  resetBuilderCatalogGuard();
  configureBuilderCatalogGuard({ ipLimit: 2, ipWindowMs: 10_000 });
  await shareBuilderQuery({ key: "10|1", ip: "mismo", compute: async () => 1 });
  await shareBuilderQuery({ key: "10|2", ip: "mismo", compute: async () => 2 });
  await assert.rejects(
    shareBuilderQuery({ key: "10|3", ip: "mismo", compute: async () => 3 }),
    CatalogBusyError,
  );
  const other = await shareBuilderQuery({ key: "10|3", ip: "otro", compute: async () => 4 });
  assert.equal(other, 4);
});
