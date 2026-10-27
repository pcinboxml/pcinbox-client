import { NextRequest, NextResponse } from "next/server";
import { getBuilderCatalog } from "@/app/arma-tu-pc-gamer/builderCatalogCache";
import {
  confirmBuilderSelection,
  parseConfirmBody,
} from "@/app/arma-tu-pc-gamer/confirmBuilderSelection";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const parsed = parseConfirmBody(body);
  if (!parsed) {
    return NextResponse.json(
      { ok: false, message: "El armado no es válido." },
      { status: 400 },
    );
  }

  try {
    const snapshot = await getBuilderCatalog();
    const result = confirmBuilderSelection(snapshot, parsed.nivel, parsed.pieces);
    return NextResponse.json(result, { status: result.ok ? 200 : 422 });
  } catch {
    return NextResponse.json(
      { ok: false, message: "No se pudo confirmar el armado." },
      { status: 503 },
    );
  }
}
