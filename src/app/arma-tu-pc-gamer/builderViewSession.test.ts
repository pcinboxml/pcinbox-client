import assert from "node:assert/strict";
import test from "node:test";
import {
  builderViewFromSearch,
  builderViewToSearch,
  clearBuilderStepViews,
  readBuilderStepView,
  writeBuilderStepView,
} from "./builderViewSession";

test("cada categoría guarda sus filtros y su página", () => {
  const storage = new Map<string, string>();
  const memory = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  };
  Object.defineProperty(globalThis, "sessionStorage", { value: memory, configurable: true });
  Object.defineProperty(globalThis, "window", { value: globalThis, configurable: true });

  writeBuilderStepView("intermedia", "procesador", {
    query: "ryzen",
    appliedQuery: "ryzen",
    page: 3,
    marcaIds: [4],
    sort: "1",
    branches: [],
    memoryType: null,
    cpuBrand: null,
    socket: "AM5",
  });
  writeBuilderStepView("intermedia", "madre", {
    query: "",
    appliedQuery: "",
    page: 2,
    marcaIds: [],
    sort: "2",
    branches: [],
    memoryType: null,
    cpuBrand: "AMD",
    socket: null,
  });

  assert.equal(readBuilderStepView("intermedia", "procesador").page, 3);
  assert.equal(readBuilderStepView("intermedia", "procesador").socket, "AM5");
  assert.equal(readBuilderStepView("intermedia", "madre").page, 2);
  assert.equal(readBuilderStepView("intermedia", "madre").cpuBrand, "AMD");

  clearBuilderStepViews("intermedia");
  assert.equal(readBuilderStepView("intermedia", "procesador").page, 1);
  assert.equal(readBuilderStepView("intermedia", "procesador").sort, "2");
});

test("la url conserva la categoría, la página y los filtros", () => {
  const search = builderViewToSearch("ram", {
    query: "ddr5",
    appliedQuery: "ddr5",
    page: 4,
    marcaIds: [8, 2],
    sort: "1",
    branches: ["leon2"],
    memoryType: "DDR5",
    cpuBrand: null,
    socket: null,
  });
  const parsed = builderViewFromSearch(search);
  assert.equal(parsed?.stepId, "ram");
  assert.equal(parsed?.view.page, 4);
  assert.equal(parsed?.view.appliedQuery, "ddr5");
  assert.equal(parsed?.view.sort, "1");
  assert.deepEqual(parsed?.view.marcaIds, [8, 2]);
  assert.deepEqual(parsed?.view.branches, ["leon2"]);
  assert.equal(parsed?.view.memoryType, "DDR5");
  assert.equal(builderViewFromSearch("?paso=no-existe"), null);
});
