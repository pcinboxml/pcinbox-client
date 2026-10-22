import assert from "node:assert/strict";
import test from "node:test";
import { textHasLooseBrand } from "./looseMatch";
import { extractDdrGenerations } from "./memoryTypeFilters";
import {
  extractProcessorSockets,
  readProcessorBrands,
} from "./motherboardFilters";

test("la marca acepta el modelo pegado y rechaza otra palabra", () => {
  assert.equal(textHasLooseBrand("INTEL", "INTELx700"), true);
  assert.equal(textHasLooseBrand("INTEL", "Intel Core i7-14700"), true);
  assert.equal(textHasLooseBrand("AMD", "AMDx570"), true);
  assert.equal(textHasLooseBrand("AMD", "AMD Ryzen 5"), true);
  assert.equal(textHasLooseBrand("INTEL", "sistema inteligente"), false);
  assert.equal(textHasLooseBrand("ASUS", "ASUSTOR NAS"), false);
  assert.equal(textHasLooseBrand("GIGABYTE", "Giga Byte B550"), true);
});

test("el filtro de procesador usa la misma marca pegada", () => {
  assert.deepEqual(readProcessorBrands({ name: "INTELx700 chipset" }), ["INTEL"]);
  assert.deepEqual(readProcessorBrands({ name: "AMDx570 placa" }), ["AMD"]);
  assert.deepEqual(readProcessorBrands({ name: "control inteligente" }), []);
});

test("el socket se lee aunque el número lleve una letra después", () => {
  assert.deepEqual(extractProcessorSockets("LGA1700X"), ["LGA 1700"]);
  assert.deepEqual(extractProcessorSockets("SOCKETAM5X"), ["AM5"]);
  assert.deepEqual(extractProcessorSockets("TEAM4"), []);
  assert.deepEqual(extractDdrGenerations("DDR5x5600"), ["DDR5"]);
});
