import assert from "node:assert/strict";
import test from "node:test";
import { buildSpecGroups } from "./specGrouping";

const psu = [
  ["Color del producto", "Negro"], ["Tipo de enfriamiento", "Activo"],
  ["Diámetro de ventilador", "12 cm"], ["Número de ventiladores", "1"],
  ["Utilizar con", "PC"], ["Certificación 80 PLUS", "Bronze"],
  ["Factor de forma de fuente de alimentación (PSU)", "ATX"],
  ["Ancho", "150 mm"], ["Profundidad", "125 mm"],
  ["Potencia total", "750 W"], ["Corriente de entrada", "10 - 5 A"],
  ["Voltaje de entrada AC", "100 - 240 V"], ["Frecuencia de entrada AC", "47 - 63 Hz"],
  ["Tipo de cableado", "No modular"], ["Conector de energía EPS (8-pin)", "Si"],
  ["Número de conectores de energía SATA", "8"],
  ["Alimentador de energía para tarjeta madre", "24-pines ATX"],
  ["Conectores de poder PCI Express (6 + 2 pin)", "1"],
].map(([prop, value]) => ({ prop, value }));

test("fuente de poder se agrupa como la referencia", () => {
  const g = Object.fromEntries(buildSpecGroups(psu).map((x) => [x.title, x.items.length]));
  assert.deepEqual(g, {
    "Diseño": 4, "Desempeño": 3, "Peso y dimensiones": 2,
    "Control de energía": 4, "Puertos e interfaces": 5,
  });
});

test("sin coincidencias queda una sola tarjeta", () => {
  const g = buildSpecGroups([{ prop: "Foo", value: "1" }, { prop: "Bar", value: "2" }]);
  assert.equal(g.length, 1);
  assert.equal(g[0].title, "Especificaciones");
});

test("group explícito se respeta", () => {
  const g = buildSpecGroups([{ prop: "X", value: "1", group: "Mi sección" }, { prop: "Y", value: "2", group: "Mi sección" }, { prop: "Peso", value: "1 kg" }, { prop: "Alto", value: "2 cm" }]);
  assert.ok(g.some((x) => x.title === "Mi sección" && x.items.length === 2));
});
