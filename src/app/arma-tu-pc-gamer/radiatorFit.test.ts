import assert from "node:assert/strict";
import test from "node:test";
import { declaredRadiators, isLiquidCooler } from "./radiatorFit";
import { selectionIssue } from "./builderFit";
import { matchesEntryLevel } from "./entryLevelRules";

type Row = { name?: string; sku?: string; description?: string; caracteristicas?: unknown; idProductExt?: string };

function piece(fields: Row) {
  return { stock: 1, active: 1, quantity: 1, ...fields } as never;
}

test("la torre no hereda el milímetro del ventilador", () => {
  const tower = piece({
    name: "Disipador de torre con ventilador de 120 mm",
    description: "Enfriamiento por aire. No es líquido.",
  });
  assert.equal(isLiquidCooler(tower), false);
  assert.deepEqual(declaredRadiators(tower), []);
  assert.equal(matchesEntryLevel("cooling", tower, {}), true);
});

test("el líquido reconoce mm, guiones, acentos, centímetros y el modelo", () => {
  assert.deepEqual(
    declaredRadiators(piece({ name: "Enfriamiento líquido 240-mm" })),
    [240],
  );
  assert.deepEqual(
    declaredRadiators(piece({ name: "Water-cooling 120 MM" })),
    [120],
  );
  assert.deepEqual(
    declaredRadiators(piece({ name: "Refrigeración líquida de 240 milímetros" })),
    [240],
  );
  assert.deepEqual(declaredRadiators(piece({ name: "AIO de 24 cm" })), [240]);
  assert.deepEqual(
    declaredRadiators(piece({ name: "ML240 RGB", sku: "AIO240" })),
    [240],
  );
  assert.deepEqual(declaredRadiators(piece({ name: "Enfriamiento líquido", sku: "360mm" })), []);
  assert.equal(isLiquidCooler(piece({ name: "Disipador de torre", sku: "AIO360" })), false);
});

test("en un líquido el 2x120 del ventilador no se vuelve otro radiador", () => {
  const cooler = piece({
    name: "ML240 Liquid",
    description: "Incluye 2 ventiladores de 120mm. Radiador de 240 mm.",
  });
  assert.deepEqual(declaredRadiators(cooler), [240]);
});

test("un líquido sin medida declarada no se inventa", () => {
  const cooler = piece({ name: "Enfriamiento líquido RGB", description: "AIO silencioso" });
  assert.equal(isLiquidCooler(cooler), true);
  assert.deepEqual(declaredRadiators(cooler), []);
  assert.equal(matchesEntryLevel("cooling", cooler, {}), true);
});

test("en entrada solo pasan líquidos de 120 o 240 cuando la medida existe", () => {
  assert.equal(
    matchesEntryLevel("cooling", piece({ name: "Líquido 360 mm" }), {}),
    false,
  );
  assert.equal(
    matchesEntryLevel("cooling", piece({ name: "Líquido 280 milímetros" }), {}),
    false,
  );
  assert.equal(
    matchesEntryLevel("cooling", piece({ name: "LC240" }), {}),
    true,
  );
});

test("el gabinete ignora ventiladores y lee el soporte del radiador", () => {
  const cabinet = piece({
    name: "Gabinete ATX",
    description:
      "Incluye 3 ventiladores de 120mm. Soporta radiador de 240mm y 360mm.",
  });
  assert.deepEqual(declaredRadiators(cabinet), [240, 360]);
  const fansOnly = piece({
    name: "Gabinete Cooler Master",
    description: "Trae 3 ventiladores de 120 mm. Panel de vidrio.",
  });
  assert.deepEqual(declaredRadiators(fansOnly), []);
});

test("hasta 360 mm abre la familia de 120, no la de 140", () => {
  const cabinet = piece({
    name: "Gabinete",
    description: "Soporte de radiador hasta 360 mm",
  });
  assert.deepEqual(declaredRadiators(cabinet), [120, 240, 360]);
});

test("la ficha declara el radiador aunque el valor no traiga unidad", () => {
  const cabinet = piece({
    name: "NZXT H5 Flow",
    caracteristicas: [{ prop: "Soporte de radiador", value: "120/240" }],
  });
  assert.deepEqual(declaredRadiators(cabinet), [120, 240]);
});

test("2x120 en el gabinete es un radiador de 240", () => {
  const cabinet = piece({
    name: "Gabinete",
    description: "Radiador frontal 2x120 o 3x120",
  });
  assert.deepEqual(declaredRadiators(cabinet), [240, 360]);
});

test("240 contra un gabinete de 120 no entra; si el gabinete no declara, se permite", () => {
  const cooler = piece({ name: "Enfriamiento líquido 240 mm" });
  const narrow = piece({
    name: "Gabinete",
    description: "Soporta radiador de 120 mm. Ventiladores 120mm.",
  });
  const open = piece({ name: "Gabinete ATX", description: "Panel lateral" });
  const selected = { gabinete: narrow };
  assert.match(
    selectionIssue("entrada", "cooling", cooler, selected) ?? "",
    /120/,
  );
  assert.equal(selectionIssue("entrada", "cooling", cooler, { gabinete: open }), null);
  assert.equal(selectionIssue("entrada", "gabinete", open, { cooling: cooler }), null);
  assert.equal(
    selectionIssue("intermedia", "gabinete", narrow, { cooling: cooler }),
    selectionIssue("intermedia", "cooling", cooler, { gabinete: narrow }),
  );
});

test("la torre cabe en un gabinete que solo declara 360", () => {
  const tower = piece({ name: "Disipador de torre", description: "Ventilador de 120mm" });
  const cabinet = piece({ name: "Gabinete", description: "Radiador hasta 360mm" });
  assert.equal(selectionIssue("entrada", "cooling", tower, { gabinete: cabinet }), null);
});
