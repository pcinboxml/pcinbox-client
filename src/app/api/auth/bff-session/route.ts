import { NextRequest, NextResponse } from "next/server";
import { BFF_COOKIE, bffCookieOptions } from "@/app/api/bff/_proxy";
import { publicEnv } from "@/app/config/env";

/**
 * Guarda el JWT solo en cookie httpOnly del origen Next (BFF).
 * El browser nunca necesita el token en JS (ni en local).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body?.token || "").trim();
    if (!token || token === "null" || token === "undefined") {
      return NextResponse.json(
        { ok: false, message: "Token requerido" },
        { status: 400 },
      );
    }

    // También intenta cookie del API (QA/PROD Domain).
    const apiBase = publicEnv.apiUrl.replace(/\/$/, "");
    let apiSetCookies: string[] = [];
    try {
      const apiResp = await fetch(`${apiBase}/user/establishAuthCookie`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (
        apiResp.ok &&
        typeof apiResp.headers.getSetCookie === "function"
      ) {
        apiSetCookies = apiResp.headers.getSetCookie();
      }
    } catch {
      // Local sin API cookie Domain: basta BFF cookie.
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.set(BFF_COOKIE, token, bffCookieOptions());
    for (const cookie of apiSetCookies) {
      res.headers.append("Set-Cookie", cookie);
    }
    return res;
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Error estableciendo sesión BFF";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(BFF_COOKIE, "", { ...bffCookieOptions(), maxAge: 0 });
  return res;
}
