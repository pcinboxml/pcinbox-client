import assert from "node:assert/strict";
import test from "node:test";
import { selectionIssue } from "./builderFit";
import { detectMidSocket, matchesMidLevel, midRamPlatform } from "./midLevelRules";

function piece(name: string, extra: Record<string, unknown> = {}) {
  return { stock: 1, active: 1, quantity: 1, name, ...extra } as never;
}

test("el procesador de intermedia es la lista del documento", () => {
  for (const name of [
    "Ryzen 5 5600",
    "Ryzen 5 5600X",
    "Ryzen 5 8400F",
    "Ryzen 7 7800X3D",
    "Ryzen 7 9700X",
    "Intel Core i5-13400F",
    "Intel Core i7-12700K",
    "Intel Core i7-14700KF",
    "Intel Core Ultra 5 225",
    "Intel Core Ultra 5 245KF",
    "Intel Core Ultra 7 265F",
    "Intel Core Ultra 7 265K",
  ]) {
    assert.equal(matchesMidLevel("procesador", piece(name), {}), true, name);
  }
  for (const name of [
    "Ryzen 5 5600XT",
    "Ryzen 5 5600G",
    "Ryzen 5 7500F",
    "Ryzen 7 7700X3D",
    "Intel Core i3-12100",
    "Intel Core i9-14900K",
    "Intel Core Ultra 9 285K",
  ]) {
    assert.equal(matchesMidLevel("procesador", piece(name), {}), false, name);
  }
});

test("la tarjeta madre entra por chipset y declara su socket", () => {
  assert.equal(matchesMidLevel("madre", piece("ASUS TUF B550M-PLUS"), {}), true);
  assert.equal(matchesMidLevel("madre", piece("Gigabyte X570 AORUS"), {}), true);
  assert.equal(matchesMidLevel("madre", piece("MSI B650E Tomahawk"), {}), true);
  assert.equal(matchesMidLevel("madre", piece("ASRock B850M"), {}), true);
  assert.equal(matchesMidLevel("madre", piece("ASUS ROG Z790"), {}), true);
  assert.equal(matchesMidLevel("madre", piece("Gigabyte B860"), {}), true);
  assert.equal(matchesMidLevel("madre", piece("ASUS ROG Z890"), {}), true);
  assert.equal(matchesMidLevel("madre", piece("Gigabyte A520M K"), {}), false);
  assert.equal(matchesMidLevel("madre", piece("MSI B450"), {}), false);
  assert.equal(detectMidSocket(piece("Ryzen 5 7600")), "AM5");
  assert.equal(detectMidSocket(piece("Intel Core i5-12400F")), "LGA1700");
  assert.equal(detectMidSocket(piece("Intel Core Ultra 5 245K")), "LGA1851");
  assert.equal(detectMidSocket(piece("Intel Core Ultra 7 265F")), "LGA1851");
  assert.equal(detectMidSocket(piece("MSI MAG B650")), "AM5");
  assert.equal(detectMidSocket(piece("ASUS Z890")), "LGA1851");
  assert.equal(detectMidSocket(piece("Gigabyte B550")), "AM4");
});

test("la tarjeta de video sigue los modelos de intermedia", () => {
  for (const name of [
    "RTX 5050",
    "RTX 5060 Ti",
    "RTX 5070 Ti",
    "RX 7600",
    "RX 7800",
    "RX 7800 XT",
    "RX 7900 XT",
    "RX 7900 XTX",
    "RX 9060 XT",
    "RX 9070 XT",
  ]) {
    assert.equal(matchesMidLevel("gpu", piece(name), {}), true, name);
  }
  for (const name of ["RX 7600 XT", "RX 7700 XT", "RX 7900", "RTX 4060", "RTX 3050"]) {
    assert.equal(matchesMidLevel("gpu", piece(name), {}), false, name);
  }
});

test("fuente, gabinete y enfriamiento respetan el rango", () => {
  assert.equal(matchesMidLevel("fuente", piece("Fuente 850W Gold"), {}), true);
  assert.equal(matchesMidLevel("fuente", piece("Fuente 1,000 W"), {}), true);
  assert.equal(matchesMidLevel("fuente", piece("Fuente 650W"), {}), false);
  assert.equal(matchesMidLevel("fuente", piece("Fuente 1200W"), {}), false);
  assert.equal(matchesMidLevel("gabinete", piece("Gabinete Mid Tower"), {}), true);
  assert.equal(matchesMidLevel("gabinete", piece("Gabinete Full Tower"), {}), true);
  assert.equal(matchesMidLevel("gabinete", piece("Gabinete ATX"), {}), true);
  assert.equal(matchesMidLevel("gabinete", piece("Corsair 4000D MED-TORRE"), {}), true);
  assert.equal(matchesMidLevel("gabinete", piece("Antec MEDIA TORRE ATX"), {}), true);
  assert.equal(matchesMidLevel("gabinete", piece("TD500 MESH V2 MI-ATX"), {}), true);
  assert.equal(matchesMidLevel("gabinete", piece("Gabinete Mini-ITX"), {}), false);
  assert.equal(matchesMidLevel("gabinete", piece("Gabinete SFF"), {}), false);
  assert.equal(matchesMidLevel("gabinete", piece("Kioto GI240 MICRO ATX"), {}), false);
  assert.equal(matchesMidLevel("gabinete", piece("Antec MINI TORRE"), {}), false);
  assert.equal(matchesMidLevel("gabinete", piece("Naceb GAMER M-ATX ITX"), {}), false);
  assert.equal(matchesMidLevel("gabinete", piece("FUENTE DE PODER 750W"), {}), false);
  assert.equal(matchesMidLevel("gabinete", piece("GABINETE P/SSD 2.5"), {}), false);
  assert.equal(matchesMidLevel("cooling", piece("Enfriamiento líquido 360 mm"), {}), true);
  assert.equal(matchesMidLevel("cooling", piece("Water cooling 240 mm"), {}), true);
  assert.equal(matchesMidLevel("cooling", piece("Líquido 280 mm"), {}), true);
  assert.equal(matchesMidLevel("cooling", piece("Water-cooling 120 MM"), {}), false);
  assert.equal(matchesMidLevel("cooling", piece("AIO 420 mm"), {}), false);
  assert.equal(
    matchesMidLevel("cooling", piece("XZEAL ENFRIAMIENTO LIQUIDO 2 FAN 120MM"), {}),
    false,
  );
  assert.equal(
    matchesMidLevel("cooling", piece("BRACKET PARA ENFRIAMIENTO LIQUIDO"), {}),
    false,
  );
  assert.equal(matchesMidLevel("cooling", piece("Disipador de torre 120 mm"), {}), true);
  assert.equal(matchesMidLevel("cooling", piece("Disipador doble torre"), {}), true);
  assert.equal(matchesMidLevel("cooling", piece("Disipador de torre 92 mm"), {}), false);
  assert.equal(matchesMidLevel("fans", piece("Ventilador negro 120 mm"), {}), true);
  assert.equal(matchesMidLevel("ssd", piece("SSD 1TB"), {}), true);
});

test("la memoria sigue el socket de la plataforma", () => {
  const am5 = { procesador: piece("Ryzen 5 7600") };
  assert.equal(midRamPlatform(am5), "DDR5");
  assert.equal(matchesMidLevel("ram", piece("Memoria DDR5 32GB"), am5), true);
  assert.equal(matchesMidLevel("ram", piece("Memoria DDR4 16GB"), am5), false);
  assert.equal(midRamPlatform({ procesador: piece("Ryzen 5 5600") }), "DDR4");
  assert.equal(
    midRamPlatform({ procesador: piece("Intel Core Ultra 5 225") }),
    "DDR5",
  );
});

test("elegir un modelo de otra lista avisa en intermedia", () => {
  assert.match(
    selectionIssue("intermedia", "procesador", piece("Intel Core i9-14900K"), {}) ?? "",
    /intermedia/,
  );
  assert.match(
    selectionIssue(
      "intermedia",
      "madre",
      piece("MSI B650"),
      { procesador: piece("Ryzen 5 5600") },
    ) ?? "",
    /AM5/,
  );
});
