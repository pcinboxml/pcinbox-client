import assert from "node:assert/strict";
import test from "node:test";
import { detectEntrySocket, entrySelectionFits, matchesEntryLevel } from "./entryLevelRules";

function piece(name: string, extra: Record<string, unknown> = {}) {
  return { stock: 1, active: 1, quantity: 1, name, ...extra } as never;
}

test("el procesador de entrada es la lista del documento y declara socket", () => {
  assert.equal(matchesEntryLevel("procesador", piece("Ryzen 5 5600"), {}), true);
  assert.equal(matchesEntryLevel("procesador", piece("Ryzen 5 5600X"), {}), true);
  assert.equal(matchesEntryLevel("procesador", piece("Ryzen 5 8500G"), {}), true);
  assert.equal(matchesEntryLevel("procesador", piece("Intel Core i5-14400F"), {}), true);
  assert.equal(matchesEntryLevel("procesador", piece("Ryzen 7 7800X3D"), {}), false);
  assert.equal(detectEntrySocket(piece("Ryzen 5 5600")), "AM4");
  assert.equal(detectEntrySocket(piece("Ryzen 5 8400F")), "AM5");
  assert.equal(detectEntrySocket(piece("Intel Core i3-12100F")), "LGA1700");
  assert.equal(detectEntrySocket(piece("Gigabyte A520M K")), "AM4");
  assert.equal(detectEntrySocket(piece("MSI B650M")), "AM5");
  assert.equal(detectEntrySocket(piece("Placa Gigabyte", { sku: "B650M-AM5" })), null);
  assert.equal(detectEntrySocket(piece("MSI B650M", { sku: "LGA1700-AM4" })), "AM5");
  assert.equal(matchesEntryLevel("procesador", piece("Procesador", { sku: "5600" }), {}), false);
});

test("la memoria de entrada exige DDR y el socket de la plataforma", () => {
  const cpu = piece("Ryzen 5 5600");
  assert.equal(matchesEntryLevel("ram", piece("Memoria DDR4 16GB"), { procesador: cpu }), true);
  assert.equal(matchesEntryLevel("ram", piece("Memoria DDR5 16GB"), { procesador: cpu }), false);
  assert.equal(matchesEntryLevel("ram", piece("Memoria 16GB"), { procesador: cpu }), false);
  assert.equal(
    entrySelectionFits("madre", piece("Placa sin chipset"), { procesador: cpu }),
    "No se pudo confirmar el socket. Tiene que coincidir con el de la otra pieza.",
  );
});
