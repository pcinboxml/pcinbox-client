import assert from "node:assert/strict";
import test from "node:test";
import type { CatalogSnapshot } from "./builderCatalogCache";
import {
  confirmBuilderSelection,
  parseConfirmBody,
} from "./confirmBuilderSelection";

function product(id: number, name: string, category: string, price: number, stock = 4) {
  return {
    idProduct: id,
    name,
    nameCategoria: category,
    price,
    stock,
    active: 1,
    description: "",
    quantity: 1,
  } as never;
}

const snapshot = {
  products: [
    product(1, "Ryzen 5 5600", "Procesadores", 1500),
    product(2, "Ryzen 7 7800X3D", "Procesadores", 9000),
    product(3, "Fuente 650W Bronze", "Fuentes de Poder", 800, 2),
  ],
  categories: [],
  marcas: [],
  loadedAt: 10,
} as CatalogSnapshot;

test("el precio confirmado es el del catálogo, no el que manda el navegador", () => {
  const parsed = parseConfirmBody({
    nivel: "entrada",
    pieces: [{ stepId: "procesador", idProduct: 1, quantity: 1, price: 1 }],
  });
  assert.ok(parsed);
  const result = confirmBuilderSelection(snapshot, parsed.nivel, parsed.pieces);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(Number(result.pieces[0].product.price), 1500);
});

test("una pieza fuera de la lista del nivel no pasa", () => {
  const result = confirmBuilderSelection(snapshot, "entrada", [
    { stepId: "procesador", idProduct: 2, quantity: 1, storeId: null },
  ]);
  assert.equal(result.ok, false);
});

test("la cantidad no puede pasar el stock del catálogo", () => {
  const result = confirmBuilderSelection(snapshot, "entrada", [
    { stepId: "fuente", idProduct: 3, quantity: 50, storeId: null },
  ]);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.pieces[0].product.quantity, 2);
});

test("un identificador que no existe se rechaza", () => {
  const result = confirmBuilderSelection(snapshot, "entrada", [
    { stepId: "procesador", idProduct: 99, quantity: 1, storeId: null },
  ]);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.message, /catálogo/i);
});
