import assert from "node:assert/strict";
import test from "node:test";
import {
  canAddDeliveryAddress,
  PCINBOX_HOME_DELIVERY_MIN_MXN,
} from "./checkoutDeliveryHelpers";

test("el mínimo de envío a domicilio de PCinBOX es $5,000", () => {
  assert.equal(PCINBOX_HOME_DELIVERY_MIN_MXN, 5000);
});

test("PC-CDMX y PC-GDL no ofrecen agregar domicilio", () => {
  assert.equal(canAddDeliveryAddress(2, 8000), false);
  assert.equal(canAddDeliveryAddress(2, 1000), false);
});

test("DicoTech siempre puede agregar domicilio", () => {
  assert.equal(canAddDeliveryAddress(3, 100), true);
  assert.equal(canAddDeliveryAddress(3, 5000), true);
});

test("PCinBOX agrega domicilio desde $5,000", () => {
  assert.equal(canAddDeliveryAddress(1, 4999.99), false);
  assert.equal(canAddDeliveryAddress(1, 5000), true);
  assert.equal(canAddDeliveryAddress(1, 8200), true);
});
