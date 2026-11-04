import ProductI from "@/app/interfaces/products/product.interface";
import {
  declaredDrawWatts,
  declaredGpuClearance,
  declaredGpuLength,
  declaredRadiators,
  declaredSupplyWatts,
  isLiquidCooler,
  pieceSocket,
  selectionIssue,
} from "@/app/arma-tu-pc-gamer/builderFit";
import { findDdrIncompatibility, collectProductDdrGenerations } from "@/app/utils/componentCompatibility";

const BASE = "http://localhost:3000/api/arma-tu-pc-gamer";
const NIVELES = ["entrada", "intermedia", "profesional"];
const STEPS = ["procesador", "madre", "ram", "ssd", "extra", "gpu", "cooling", "gabinete", "fuente"];
const PAIRS: [string, string][] = [
  ["procesador", "madre"],
  ["madre", "procesador"],
  ["ram", "madre"],
  ["madre", "ram"],
  ["gpu", "gabinete"],
  ["gabinete", "gpu"],
  ["cooling", "gabinete"],
  ["gabinete", "cooling"],
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchStep(nivel: string, stepId: string): Promise<ProductI[]> {
  const out: ProductI[] = [];
  for (let page = 1; page < 200; page++) {
    let body: { products: ProductI[]; totalPages: number } | null = null;
    for (let tries = 0; tries < 6 && !body; tries++) {
      const res = await fetch(`${BASE}?step=${stepId}&nivel=${nivel}&page=${page}&limit=24`);
      if (res.status === 429) {
        await sleep(1200);
        continue;
      }
      body = await res.json();
    }
    if (!body) throw new Error(`no data ${nivel} ${stepId} ${page}`);
    out.push(...body.products);
    if (page >= body.totalPages) break;
    await sleep(150);
  }
  return out;
}

const short = (p: ProductI) => String(p.name ?? "").slice(0, 70);

async function main() {
  const report: Record<string, unknown> = {};
  for (const nivel of NIVELES) {
    const catalog: Record<string, ProductI[]> = {};
    for (const stepId of STEPS) catalog[stepId] = await fetchStep(nivel, stepId);
    const counts = Object.fromEntries(STEPS.map((s) => [s, catalog[s].length]));

    const unknown = {
      cpuSocket: catalog.procesador.filter((p) => !pieceSocket(nivel, p)).map(short),
      boardSocket: catalog.madre.filter((p) => !pieceSocket(nivel, p)).map(short),
      boardDdr: catalog.madre.filter((p) => !collectProductDdrGenerations(p).length).map(short),
      ramDdr: catalog.ram.filter((p) => !collectProductDdrGenerations(p).length).map(short),
      gpuLength: catalog.gpu.filter((p) => declaredGpuLength(p) == null).length,
      caseGpuClearance: catalog.gabinete.filter((p) => declaredGpuClearance(p) == null).length,
      liquidNoRadiator: catalog.cooling.filter((p) => isLiquidCooler(p) && !declaredRadiators(p).length).map(short),
      caseNoRadiator: catalog.gabinete.filter((p) => !declaredRadiators(p).length).length,
      cpuWatts: catalog.procesador.filter((p) => declaredDrawWatts(p, "cpu") == null).length,
      gpuWatts: catalog.gpu.filter((p) => declaredDrawWatts(p, "gpu") == null).length,
      psuWatts: catalog.fuente.filter((p) => declaredSupplyWatts(p) == null).map(short),
    };

    const blocked: Record<string, { reason: string; n: number; sample: string }> = {};
    let checked = 0;
    for (const [stepId, partnerId] of PAIRS) {
      for (const product of catalog[stepId]) {
        for (const partner of catalog[partnerId]) {
          checked++;
          const issue =
            selectionIssue(nivel, stepId, { ...product, quantity: 1 }, { [partnerId]: partner }) ??
            findDdrIncompatibility(product, [partner])?.message?.slice(0, 80) ??
            null;
          if (!issue) continue;
          const key = `${stepId}<-${partnerId}: ${issue.replace(/\d{2,4}\s*(mm|W)/g, "N $1").replace(/".*?"/g, '"…"').slice(0, 110)}`;
          blocked[key] ??= { reason: issue, n: 0, sample: `${short(product)}  ||  ${short(partner)}` };
          blocked[key].n++;
        }
      }
    }
    report[nivel] = { counts, unknown, checked, blocked: Object.entries(blocked).map(([k, v]) => ({ k, n: v.n, sample: v.sample })) };
  }
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
