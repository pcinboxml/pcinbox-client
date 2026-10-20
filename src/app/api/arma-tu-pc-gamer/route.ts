import { NextRequest, NextResponse } from "next/server";
import { getBuilderCatalog } from "@/app/arma-tu-pc-gamer/builderCatalogCache";
import {
  parseBuilderRequest,
  queryBuilderCatalog,
} from "@/app/arma-tu-pc-gamer/builderCatalogQuery";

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
    const page = queryBuilderCatalog(snapshot, parsed);
    return NextResponse.json({ ok: true, ...page });
  } catch {
    return NextResponse.json(
      { ok: false, message: "No se pudo cargar el catálogo del armado." },
      { status: 503 },
    );
  }
}
