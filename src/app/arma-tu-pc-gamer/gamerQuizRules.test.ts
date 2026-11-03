import assert from "node:assert/strict";
import test from "node:test";
import { isQuizComplete, recommendTiers } from "./gamerQuizRules";

const tiers = (answers: Parameters<typeof recommendTiers>[0]) =>
  recommendTiers(answers).map((item) => `${item.tier}${item.primary ? "*" : ""}`);

test("uso y presupuesto alineados recomiendan un solo nivel", () => {
  assert.deepEqual(tiers({ uso: "esports", presupuesto: "bajo", resolucion: "1080p" }), ["entrada*"]);
  assert.deepEqual(tiers({ uso: "aaa", presupuesto: "medio", resolucion: "1440p" }), ["intermedia*"]);
  assert.deepEqual(tiers({ uso: "pro", presupuesto: "alto", resolucion: "4k" }), ["profesional*"]);
});

test("la resolución sube la necesidad aunque el uso sea ligero", () => {
  assert.deepEqual(tiers({ uso: "esports", presupuesto: "alto", resolucion: "4k" }), ["profesional*"]);
});

test("si el presupuesto no alcanza, la principal es la que cabe y la alternativa sube un nivel", () => {
  assert.deepEqual(tiers({ uso: "pro", presupuesto: "medio", resolucion: "nose" }), [
    "intermedia*",
    "profesional",
  ]);
  assert.deepEqual(tiers({ uso: "pro", presupuesto: "bajo", resolucion: "4k" }), [
    "entrada*",
    "intermedia",
  ]);
});

test("si sobra presupuesto, se sugiere el siguiente nivel como alternativa", () => {
  assert.deepEqual(tiers({ uso: "esports", presupuesto: "alto", resolucion: "1080p" }), [
    "entrada*",
    "intermedia",
  ]);
});

test("jugar y trabajar recomienda la intermedia", () => {
  assert.deepEqual(tiers({ uso: "trabajo", presupuesto: "medio", resolucion: "1080p" }), ["intermedia*"]);
  assert.deepEqual(tiers({ uso: "trabajo", presupuesto: "bajo", resolucion: "1080p" }), [
    "entrada*",
    "intermedia",
  ]);
});

test("sin presupuesto definido manda la necesidad", () => {
  assert.deepEqual(tiers({ uso: "stream", presupuesto: "nose", resolucion: "nose" }), ["intermedia*"]);
});

test("el cuestionario solo está completo con respuestas válidas", () => {
  assert.equal(isQuizComplete({ uso: "aaa", presupuesto: "medio" }), false);
  assert.equal(isQuizComplete({ uso: "aaa", presupuesto: "medio", resolucion: "8k" }), false);
  assert.equal(isQuizComplete({ uso: "aaa", presupuesto: "medio", resolucion: "1440p" }), true);
});
