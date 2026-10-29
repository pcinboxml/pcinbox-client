import assert from "node:assert/strict";
import test from "node:test";
import type { CatalogSnapshot } from "./builderCatalogCache";
import { queryBuilderCatalog, type BuilderCatalogRequest } from "./builderCatalogQuery";

function product(id: string, name: string, category: string) {
  return {
    idProduct: id,
    name,
    stock: 4,
    active: 1,
    nameCategoria: category,
  } as never;
}

function request(partial: Partial<BuilderCatalogRequest>): BuilderCatalogRequest {
  return {
    stepId: "madre",
    nivel: "intermedia",
    page: 1,
    limit: 12,
    q: "",
    marcaIds: [],
    sort: "",
    branches: [],
    memoryType: null,
    cpuBrand: null,
    socket: null,
    socketLock: null,
    platformLock: null,
    memoryLock: null,
    radiators: [],
    gpuLength: null,
    gpuClearance: null,
    minSupply: null,
    maxDraw: null,
    excludeId: null,
    ...partial,
  };
}

function ids(snapshot: CatalogSnapshot, partial: Partial<BuilderCatalogRequest>) {
  return queryBuilderCatalog(snapshot, request(partial)).products.map((item) => item.idProduct);
}

const snapshot = {
  products: [
    product("board-ok", "MSI B650 Tomahawk", "Tarjetas Madre"),
    product("board-mix", "MSI B650 y tambien B550", "Tarjetas Madre"),
    product("liquid", "Enfriamiento liquido 240 mm", "Enfriamiento"),
    product("air", "Disipador torre cpu", "Enfriamiento"),
    product("case-360", "Gabinete mid tower radiador 360 mm", "Gabinetes"),
    product("case-plain", "Gabinete mid tower", "Gabinetes"),
    product("gpu-long", "RTX 5070 largo 340 mm", "Tarjetas de Video"),
    product("gpu-short", "RTX 5070 largo 280 mm", "Tarjetas de Video"),
    product("gpu-plain", "RTX 5070", "Tarjetas de Video"),
    product("psu-850", "Fuente 850W Gold", "Fuentes de Poder"),
    product("psu-1000", "Fuente 1000W Gold", "Fuentes de Poder"),
    product("cpu-hot", "Ryzen 7 9700X 250W", "Procesadores"),
    product("cpu-cool", "Ryzen 7 9700X 65W", "Procesadores"),
  ],
  categories: [],
  marcas: [],
  loadedAt: 0,
} as CatalogSnapshot;

test("un procesador AMD sale del catálogo si la madre es Intel", () => {
  const withIntel = {
    ...snapshot,
    products: [
      ...snapshot.products,
      product("cpu-intel", "Intel Core i5-14400", "Procesadores"),
      product("board-intel", "MSI PRO B760-P comparado con AM5", "Tarjetas Madre"),
    ],
  } as CatalogSnapshot;
  assert.deepEqual(
    ids(withIntel, { stepId: "procesador", nivel: "intermedia", platformLock: "INTEL", socketLock: "LGA1700" }),
    ["cpu-intel"],
  );
  assert.deepEqual(
    ids(withIntel, { stepId: "madre", nivel: "intermedia", platformLock: "AMD", socketLock: "AM5" }),
    ["board-ok"],
  );
});

test("el socket ambiguo sale del catálogo cuando la otra pieza ya tiene socket", () => {
  assert.deepEqual(ids(snapshot, { socketLock: "AM5" }), ["board-ok"]);
});

test("el líquido sin el radiador del gabinete sale y la torre se queda", () => {
  assert.deepEqual(
    ids(snapshot, { stepId: "cooling", nivel: "intermedia", radiators: [360] }),
    ["air"],
  );
});

test("el gabinete sin medida de video sale cuando la tarjeta ya declaró su largo", () => {
  assert.deepEqual(
    ids(snapshot, { stepId: "gabinete", nivel: "intermedia", gpuLength: 320 }),
    [],
  );
});

test("la tarjeta que no declara largo no entra si el gabinete ya dio el espacio", () => {
  assert.deepEqual(
    ids(snapshot, { stepId: "gpu", nivel: "intermedia", gpuClearance: 300 }),
    ["gpu-short"],
  );
});

test("la fuente por debajo de los watts declarados sale del catálogo", () => {
  assert.deepEqual(
    ids(snapshot, { stepId: "fuente", nivel: "intermedia", minSupply: 900 }),
    ["psu-1000"],
  );
});

test("la búsqueda encuentra el sku y el socket no lo toma", () => {
  const withSku = {
    ...snapshot,
    products: [
      ...snapshot.products,
      { ...product("board-sku", "MSI B650 Tomahawk", "Tarjetas Madre"), sku: "CLAVE-AM5-99" },
      product("board-named", "MSI B650 socket AM5", "Tarjetas Madre"),
    ],
  } as CatalogSnapshot;
  assert.deepEqual(ids(withSku, { q: "CLAVE-AM5-99" }), ["board-sku"]);
  assert.deepEqual(ids(withSku, { socket: "AM5" }), ["board-named"]);
});

test("el procesador que declara más watts que la fuente restante sale", () => {
  assert.deepEqual(
    ids(snapshot, { stepId: "procesador", nivel: "intermedia", maxDraw: 100 }),
    ["cpu-cool"],
  );
});
