import { NextRequest, NextResponse } from "next/server";
import { getBuilderCatalog } from "@/app/arma-tu-pc-gamer/builderCatalogCache";
import {
  CatalogAbortedError,
  CatalogBusyError,
  shareBuilderQuery,
} from "@/app/arma-tu-pc-gamer/builderCatalogGuard";
import {
  BuilderCatalogRequest,
  parseBuilderRequest,
  queryBuilderCatalog,
} from "@/app/arma-tu-pc-gamer/builderCatalogQuery";

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "local";
}

function catalogKey(loadedAt: number, request: BuilderCatalogRequest): string {
  return [
    loadedAt,
    request.stepId,
    request.nivel,
    request.page,
    request.limit,
    request.q,
    request.marcaIds.join(","),
    request.sort,
    request.branches.join(","),
    request.memoryType ?? "",
    request.cpuBrand ?? "",
    request.socket ?? "",
    request.socketLock ?? "",
    request.platformLock ?? "",
    request.memoryLock ?? "",
    request.radiators.join(","),
    request.gpuLength ?? "",
    request.gpuClearance ?? "",
    request.minSupply ?? "",
    request.maxDraw ?? "",
    request.excludeId ?? "",
  ].join("|");
}

export async function GET(request: NextRequest) {
  const parsed = parseBuilderRequest(request.nextUrl.searchParams);
  if (!parsed) {
    return NextResponse.json(
      { ok: false, message: "El paso del armado no es válido." },
      { status: 400 },
    );
  }

  try {
    const snapshot = await getBuilderCatalog();
    const page = await shareBuilderQuery({
      key: catalogKey(snapshot.loadedAt, parsed),
      ip: clientIp(request),
      signal: request.signal,
      compute: async () => ({ ok: true as const, ...queryBuilderCatalog(snapshot, parsed) }),
    });
    return NextResponse.json(page);
  } catch (error) {
    if (error instanceof CatalogAbortedError) {
      return new NextResponse(null, { status: 499 });
    }
    if (error instanceof CatalogBusyError) {
      return NextResponse.json(
        { ok: false, message: "Hay muchas consultas del armado. Intenta de nuevo." },
        { status: 429, headers: { "Retry-After": "1" } },
      );
    }
    return NextResponse.json(
      { ok: false, message: "No se pudo cargar el catálogo del armado." },
      { status: 503 },
    );
  }
}
