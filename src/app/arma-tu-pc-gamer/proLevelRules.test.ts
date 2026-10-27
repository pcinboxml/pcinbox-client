import assert from "node:assert/strict";
import test from "node:test";
import { selectionIssue } from "./builderFit";
import { detectProSocket, matchesProLevel, proRamPlatform } from "./proLevelRules";

function piece(name: string, extra: Record<string, unknown> = {}) {
  return { stock: 1, active: 1, quantity: 1, name, ...extra } as never;
}

test("el procesador profesional es la lista del documento", () => {
  for (const name of [
    "Ryzen 7 9700",
    "Ryzen 7 9700X",
    "Ryzen 7 9800X3D",
    "Ryzen 7 9850X3D",
    "Ryzen 7 7800X3D",
    "Ryzen 9 9900X",
    "Ryzen 9 9900X3D",
    "Ryzen 9 9950X",
    "Ryzen 9 9950X3D",
    "Ryzen 9 9950X3D2",
    "Intel Core i7-13700",
    "Intel Core i7-13700F",
    "Intel Core i7-13700K",
    "Intel Core i7-13700KF",
    "Intel Core i7-14700KF",
    "Intel Core i9-13900K",
    "Intel Core i9-14900",
    "Intel Core i9-14900KF",
    "Intel Core i9-14900KS",
    "Intel Core Ultra 7 265",
    "Intel Core Ultra 7 265K",
    "Intel Core Ultra 7 265KF",
    "Intel Core Ultra 9 285K",
    "Intel Core Ultra 9 285KF",
  ]) {
    assert.equal(matchesProLevel("procesador", piece(name), {}), true, name);
  }
  for (const name of [
    "Ryzen 5 5600X",
    "Ryzen 5 7600",
    "Ryzen 7 7700X",
    "Ryzen 9 7950X",
    "Intel Core i5-14600K",
    "Intel Core i7-12700K",
    "Intel Core Ultra 5 245K",
    "Intel Core Ultra 7 285K",
    "Intel Core Ultra 9 285",
  ]) {
    assert.equal(matchesProLevel("procesador", piece(name), {}), false, name);
  }
});

test("la tarjeta madre profesional entra por chipset", () => {
  assert.equal(matchesProLevel("madre", piece("ASUS TUF B550M-PLUS"), {}), true);
  assert.equal(matchesProLevel("madre", piece("Gigabyte X570 AORUS"), {}), true);
  assert.equal(matchesProLevel("madre", piece("MSI B650E Tomahawk"), {}), true);
  assert.equal(matchesProLevel("madre", piece("ASRock B850M"), {}), true);
  assert.equal(matchesProLevel("madre", piece("ASUS ROG Z790"), {}), true);
  assert.equal(matchesProLevel("madre", piece("Gigabyte B860"), {}), true);
  assert.equal(matchesProLevel("madre", piece("ASUS ROG Z890"), {}), true);
  assert.equal(matchesProLevel("madre", piece("Gigabyte A520M K"), {}), false);
  assert.equal(matchesProLevel("madre", piece("MSI B450"), {}), false);
  assert.equal(detectProSocket(piece("AMD Ryzen 7 9700X")), "AM5");
  assert.equal(detectProSocket(piece("Intel Core i9-14900K")), "LGA1700");
  assert.equal(detectProSocket(piece("Intel Core Ultra 9 285K")), "LGA1851");
  assert.equal(detectProSocket(piece("ASUS ROG STRIX B650-A")), "AM5");
});

test("el video profesional es la lista del documento", () => {
  for (const name of [
    "RTX 5070",
    "RTX 5070 Ti",
    "RTX 5080",
    "RTX 5090",
    "RX 7600",
    "RX 7700",
    "RX 7800",
    "RX 7800 XT",
    "RX 7900 XT",
    "RX 7900 XTX",
    "RX 9050",
    "RX 9060 XT",
    "RX 9070 XT",
  ]) {
    assert.equal(matchesProLevel("gpu", piece(name), {}), true, name);
  }
  for (const name of [
    "RTX 5050",
    "RTX 5060",
    "RTX 5060 Ti",
    "RTX 4060",
    "RX 7600 XT",
    "RX 7700 XT",
    "RX 7800 XTX",
    "RX 7900",
  ]) {
    assert.equal(matchesProLevel("gpu", piece(name), {}), false, name);
  }
});

test("fuente, gabinete y enfriamiento profesional", () => {
  assert.equal(matchesProLevel("fuente", piece("Fuente 850W Gold"), {}), true);
  assert.equal(matchesProLevel("fuente", piece("Fuente 1,600 W"), {}), true);
  assert.equal(matchesProLevel("fuente", piece("Fuente 1200W"), {}), true);
  assert.equal(matchesProLevel("fuente", piece("Fuente 750W"), {}), false);
  assert.equal(matchesProLevel("fuente", piece("Fuente 1650W"), {}), false);
  assert.equal(matchesProLevel("gabinete", piece("Gabinete Mid Tower"), {}), true);
  assert.equal(matchesProLevel("gabinete", piece("Gabinete Full Tower"), {}), true);
  assert.equal(matchesProLevel("gabinete", piece("Corsair 4000D MED-TORRE"), {}), true);
  assert.equal(matchesProLevel("gabinete", piece("Gabinete Mini-ITX"), {}), false);
  assert.equal(matchesProLevel("gabinete", piece("Kioto GI240 MICRO ATX"), {}), false);
  assert.equal(matchesProLevel("cooling", piece("Enfriamiento líquido 360 mm"), {}), true);
  assert.equal(matchesProLevel("cooling", piece("Líquido 280 mm"), {}), true);
  assert.equal(matchesProLevel("cooling", piece("Water-cooling 120 MM"), {}), false);
  assert.equal(matchesProLevel("cooling", piece("AIO 420 mm"), {}), false);
  assert.equal(matchesProLevel("cooling", piece("Disipador doble torre"), {}), true);
  assert.equal(matchesProLevel("cooling", piece("Disipador de torre 92 mm"), {}), false);
  assert.equal(matchesProLevel("fans", piece("Ventilador negro 120 mm"), {}), true);
  assert.equal(matchesProLevel("ssd", piece("SSD 1TB"), {}), true);
});

test("la memoria profesional sigue la plataforma", () => {
  const am5 = { procesador: piece("Ryzen 7 9700X") };
  const ultra = { procesador: piece("Intel Core Ultra 9 285K") };
  const am4 = { madre: piece("ASUS TUF B550") };
  assert.equal(proRamPlatform(am5), "DDR5");
  assert.equal(proRamPlatform(ultra), "DDR5");
  assert.equal(proRamPlatform(am4), "DDR4");
  assert.equal(matchesProLevel("ram", piece("Memoria DDR5 32GB"), am5), true);
  assert.equal(matchesProLevel("ram", piece("Memoria DDR4 16GB"), am5), false);
  assert.equal(
    selectionIssue("profesional", "procesador", piece("Ryzen 5 7600"), {}),
    "Ese procesador no está en la lista de PC profesional.",
  );
  assert.match(
    selectionIssue(
      "profesional",
      "madre",
      piece("ASUS TUF B550"),
      { procesador: piece("Ryzen 7 9700X") },
    ) ?? "",
    /AM4/,
  );
});
