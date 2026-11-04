import ProductI from "@/app/interfaces/products/product.interface";
import { pieceSocket, selectionIssue } from "@/app/arma-tu-pc-gamer/builderFit";
import { collectProductDdrGenerations } from "@/app/utils/componentCompatibility";

const BASE = "http://localhost:3000/api/arma-tu-pc-gamer";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchStep(nivel: string, stepId: string): Promise<ProductI[]> {
  const out: ProductI[] = [];
  for (let page = 1; page < 200; page++) {
    let body: { products: ProductI[]; totalPages: number } | null = null;
    while (!body) {
      const res = await fetch(`${BASE}?step=${stepId}&nivel=${nivel}&page=${page}&limit=24`);
      if (res.status === 429) { await sleep(1200); continue; }
      body = await res.json();
    }
    out.push(...body.products);
    if (page >= body.totalPages) break;
  }
  return out;
}

async function main() {
  for (const nivel of ["entrada", "intermedia", "profesional"]) {
    const rams = await fetchStep(nivel, "ram");
    const boards = await fetchStep(nivel, "madre");
    const suspicious = new Map<string, number>();
    for (const ram of rams) {
      for (const board of boards) {
        const issue = selectionIssue(nivel, "ram", { ...ram, quantity: 1 }, { madre: board });
        if (!issue) continue;
        const r = collectProductDdrGenerations(ram);
        const b = collectProductDdrGenerations(board);
        if (r.some((g) => b.includes(g))) {
          const key = `${issue} | ram ${r.join("/")} ${String(ram.name).slice(0, 50)} | madre ${b.join("/")} ${pieceSocket(nivel, board) ?? "?"} ${String(board.name).slice(0, 60)}`;
          suspicious.set(key, (suspicious.get(key) ?? 0) + 1);
        }
      }
    }
    console.log(`== ${nivel}: ${rams.length} ram x ${boards.length} madre, sospechosos ${suspicious.size}`);
    for (const key of [...suspicious.keys()].slice(0, 15)) console.log("  ", key);
  }
}

main();
