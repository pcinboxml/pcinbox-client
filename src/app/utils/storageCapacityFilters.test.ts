import assert from "node:assert/strict";
import test from "node:test";
import {
  collectStorageCapacitiesFromProducts,
  extractStorageCapacities,
  isCapacityFilterCategoryName,
  isStorageCapacityProp,
  isStorageCategoryName,
  parseStorageCapacityGb,
  productMatchesStorageCapacity,
  readProductStorageCapacities,
} from "./storageCapacityFilters";

test("detecta la categoría Almacenamiento con acentos y plural", () => {
  assert.equal(isStorageCategoryName("Almacenamiento"), true);
  assert.equal(isStorageCategoryName("ALMACENAMIENTOS"), true);
  assert.equal(isStorageCategoryName("Disco / Almacenamiento"), true);
  assert.equal(isStorageCategoryName("Memoria RAM"), false);
});

test("el filtro de capacidad aplica a Almacenamiento y Memoria RAM", () => {
  assert.equal(isCapacityFilterCategoryName("Almacenamiento"), true);
  assert.equal(isCapacityFilterCategoryName("Memoria RAM"), true);
  assert.equal(isCapacityFilterCategoryName("MEMORIAS"), true);
  assert.equal(isCapacityFilterCategoryName("Procesadores"), false);
});

test("extrae GB y TB del nombre y omite velocidades Gb/s", () => {
  assert.deepEqual(extractStorageCapacities("SSD NVMe 512GB M.2"), [
    { gb: 512, label: "512 GB" },
  ]);
  assert.deepEqual(extractStorageCapacities("Disco duro 1TB SATA"), [
    { gb: 1024, label: "1 TB" },
  ]);
  assert.deepEqual(extractStorageCapacities("SSD 480 GB"), [
    { gb: 480, label: "480 GB" },
  ]);
  assert.deepEqual(extractStorageCapacities("SSD 2 TB NVMe"), [
    { gb: 2048, label: "2 TB" },
  ]);
  assert.deepEqual(extractStorageCapacities("Interfaz SATA 6Gb/s"), []);
  assert.deepEqual(extractStorageCapacities("Transferencia 6 Gbps"), []);
  assert.deepEqual(extractStorageCapacities("USB 3.0 Gen1"), []);
  // "SSD" / "SATA" no deben anular un GB real (falso positivo de Gb/s).
  assert.deepEqual(extractStorageCapacities("Kingston A400 240GB SSD SATA"), [
    { gb: 240, label: "240 GB" },
  ]);
});

test("lee capacidad de la ficha y cae a name/descripcion si no hay specs", () => {
  assert.deepEqual(
    readProductStorageCapacities({
      name: "SSD generico",
      caracteristicas: [
        { prop: "Capacidad", value: "1 TB" },
        { prop: "Interfaz", value: "SATA 6Gb/s" },
      ],
    }),
    [{ gb: 1024, label: "1 TB" }],
  );

  assert.deepEqual(
    readProductStorageCapacities({
      name: "Kingston A400 240GB",
      description: "SSD SATA",
      caracteristicas: null,
    }),
    [{ gb: 240, label: "240 GB" }],
  );

  assert.deepEqual(
    readProductStorageCapacities({
      name: "Disco sin dato de tamaño",
      description: "Unidad interna",
    }),
    [],
  );
});

test("lee capacidad típica de módulos RAM desde nombre o ficha", () => {
  assert.deepEqual(
    readProductStorageCapacities({
      name: "Memoria RAM DDR5 16GB 5600MHz",
      caracteristicas: null,
    }),
    [{ gb: 16, label: "16 GB" }],
  );

  assert.deepEqual(
    extractStorageCapacities("Kit RAM 2x8GB DDR4 3200"),
    [{ gb: 8, label: "8 GB" }],
  );

  assert.deepEqual(
    readProductStorageCapacities({
      name: "Memoria Kingston Fury",
      caracteristicas: [{ prop: "Capacidad de memoria", value: "32 GB" }],
    }),
    [{ gb: 32, label: "32 GB" }],
  );

  assert.deepEqual(
    readProductStorageCapacities({
      name: "Memoria DDR4 4GB",
    }),
    [{ gb: 4, label: "4 GB" }],
  );
});

test("props de capacidad y no de velocidad", () => {
  assert.equal(isStorageCapacityProp("Capacidad"), true);
  assert.equal(isStorageCapacityProp("Storage capacity"), true);
  assert.equal(isStorageCapacityProp("Capacidad de memoria"), true);
  assert.equal(isStorageCapacityProp("Velocidad de lectura"), false);
  assert.equal(isStorageCapacityProp("Frecuencia de memoria"), false);
});

test("match, collect y parse de URL", () => {
  const products = [
    { name: "SSD 512GB" },
    { name: "HDD 1TB" },
    { name: "SSD sin capacidad" },
  ];

  assert.equal(productMatchesStorageCapacity(products[0], 512), true);
  assert.equal(productMatchesStorageCapacity(products[1], 1024), true);
  assert.equal(productMatchesStorageCapacity(products[2], 512), false);

  assert.deepEqual(collectStorageCapacitiesFromProducts(products), [
    { gb: 512, label: "512 GB" },
    { gb: 1024, label: "1 TB" },
  ]);

  assert.equal(parseStorageCapacityGb("512"), 512);
  assert.equal(parseStorageCapacityGb("1 TB"), 1024);
  assert.equal(parseStorageCapacityGb(""), null);
});
