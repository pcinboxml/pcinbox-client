import assert from "node:assert/strict";
import test from "node:test";
import { declaredDrawWatts, declaredGpuLength, selectionIssue } from "./builderFit";

function piece(name: string, extra: Record<string, unknown> = {}) {
  return { stock: 1, active: 1, quantity: 1, name, ...extra } as never;
}

test("el sku no declara socket, largo ni consumo", () => {
  assert.equal(declaredGpuLength(piece("RTX 5070", { sku: "largo 320 mm" })), null);
  assert.equal(declaredDrawWatts(piece("Ryzen 5 7600", { sku: "250W" }), "cpu"), null);
  assert.match(
    selectionIssue("intermedia", "madre", piece("MSI B650", { sku: "AM4" }), {
      procesador: piece("Ryzen 5 7600"),
    }) ?? "",
    /^$/,
  );
});

test("una madre Intel no acepta un procesador AMD", () => {
  const board = piece("MSI PRO B760-P", {
    description: "comparado con AM5",
    caracteristicas: [{ prop: "Marca del procesador", value: "Intel" }],
  });
  const cases = [
    ["intermedia", piece("AMD Ryzen 5 7600")],
    ["profesional", piece("AMD Ryzen 7 9700X")],
  ] as const;
  for (const [nivel, cpu] of cases) {
    assert.match(
      selectionIssue(nivel, "procesador", cpu, { madre: board }) ?? "",
      /Intel y el procesador es AMD/,
      nivel,
    );
    assert.match(
      selectionIssue(nivel, "madre", board, { procesador: cpu }) ?? "",
      /Intel y el procesador es AMD/,
      nivel,
    );
  }
});

test("una madre B650 sigue aceptando un Ryzen de la misma plataforma", () => {
  assert.equal(
    selectionIssue("intermedia", "procesador", piece("Ryzen 5 7600"), { madre: piece("MSI B650") }),
    null,
  );
  assert.equal(
    selectionIssue("profesional", "procesador", piece("Ryzen 7 9700X"), { madre: piece("MSI B650") }),
    null,
  );
});

test("el socket sin confirmar no pasa en los tres niveles", () => {
  assert.match(
    selectionIssue("entrada", "madre", piece("Gigabyte A520M K B650M H"), {
      procesador: piece("Ryzen 5 5600"),
    }) ?? "",
    /socket/i,
  );
  for (const nivel of ["intermedia", "profesional"]) {
    assert.match(
      selectionIssue(nivel, "madre", piece("MSI B650 y tambien B550"), {
        procesador: piece("Ryzen 5 7600"),
      }) ?? "",
      /socket/i,
      nivel,
    );
  }
});

test("un dato de medida faltante no vuelve incompatible el líquido ni la tarjeta", () => {
  const cooler = piece("Enfriamiento liquido para CPU");
  const radCase = piece("Gabinete mid tower radiador 360 mm");
  const gpu = piece("RTX 5070");
  const gpuCase = piece("Gabinete mid tower gpu 320 mm");
  for (const nivel of ["entrada", "intermedia", "profesional"]) {
    assert.equal(selectionIssue(nivel, "cooling", cooler, { gabinete: radCase }), null, nivel);
  }
  for (const nivel of ["intermedia", "profesional"]) {
    assert.equal(selectionIssue(nivel, "gpu", gpu, { gabinete: gpuCase }), null, nivel);
  }
});

test("con las dos medidas declaradas, lo que no cabe sí se bloquea", () => {
  const longGpu = piece("RTX 5070 largo 340 mm");
  const gpuCase = piece("Gabinete mid tower gpu 320 mm");
  for (const nivel of ["intermedia", "profesional"]) {
    assert.match(selectionIssue(nivel, "gpu", longGpu, { gabinete: gpuCase }) ?? "", /340|320/, nivel);
    assert.match(selectionIssue(nivel, "gabinete", gpuCase, { gpu: longGpu }) ?? "", /340|320/, nivel);
  }
});

test("la ficha técnica también cuenta, no solo el nombre", () => {
  const board = piece("MSI PRO B760M-P", {
    caracteristicas: [{ prop: "Socket de procesador", value: "LGA 1700" }],
  });
  assert.match(
    selectionIssue("intermedia", "procesador", piece("AMD Ryzen 5 7600"), { madre: board }) ?? "",
    /Intel|socket/i,
  );
});

test("la fuente tiene que cubrir los watts declarados por procesador y video", () => {
  const cpu = piece("Ryzen 7 9700X 250W");
  const gpu = piece("RTX 5070 550W");
  const small = piece("Fuente 750W Gold");
  const enough = piece("Fuente 1000W Gold");
  assert.match(
    selectionIssue("intermedia", "fuente", small, { procesador: cpu, gpu }) ?? "",
    /750 W/,
  );
  assert.equal(
    selectionIssue("intermedia", "fuente", enough, { procesador: cpu, gpu }),
    null,
  );
  assert.equal(
    selectionIssue("profesional", "fuente", enough, { procesador: cpu, gpu }),
    null,
  );
});

test("la fuente recomendada en la tarjeta no se suma como consumo", () => {
  const gpu = piece("RTX 5070 220W fuente recomendada 850W");
  assert.equal(declaredDrawWatts(gpu, "gpu"), 220);
});
