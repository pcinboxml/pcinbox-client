import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { publicEnv } from "@/app/config/env";
import { serverEnv } from "@/app/config/serverEnv";
import { BFF_COOKIE, bffCookieOptions } from "@/app/api/bff/_proxy";

/**
 * Google → cookies httpOnly (BFF en origen Next + API Domain si aplica).
 * No envía JWT al browser.
 */
export async function POST(req: NextRequest) {
  try {
    const secret =
      serverEnv.nextAuthSecret ||
      publicEnv.nextAuthSecret ||
      (process.env.NODE_ENV === "development"
        ? "dev-pcinbox-nextauth-secret"
        : undefined);

    const token = await getToken({ req, secret });
    const apiJwt = String((token as any)?.apiToken || "").trim();
    const idUser = (token as any)?.idUser;
    const email = (token as any)?.email || token?.email;
    const name = (token as any)?.name || token?.name;
    const totalFavorites = (token as any)?.totalFavorites;

    if (!apiJwt || !idUser) {
      return NextResponse.json(
        { ok: false, message: "No hay sesión Google válida para intercambiar." },
        { status: 401 },
      );
    }

    const apiBase = publicEnv.apiUrl.replace(/\/$/, "");
    const apiResp = await fetch(`${apiBase}/user/establishAuthCookie`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: apiJwt }),
    });

    if (!apiResp.ok) {
      const errBody = await apiResp.json().catch(() => ({}));
      return NextResponse.json(
        {
          ok: false,
          message:
            errBody?.message ||
            "No se pudo establecer la cookie de sesión en el API.",
        },
        { status: apiResp.status },
      );
    }

    const setCookies =
      typeof apiResp.headers.getSetCookie === "function"
        ? apiResp.headers.getSetCookie()
        : [];

    const res = NextResponse.json({
      ok: true,
      data: {
        idUser: String(idUser),
        email: email || "",
        name: name || "",
        lastname: "",
        totalFavorites: Number(totalFavorites || 0),
        authGoogle: true,
      },
    });

    // Cookie BFF same-origin (cubre local sin Domain).
    res.cookies.set(BFF_COOKIE, apiJwt, bffCookieOptions());

    for (const cookie of setCookies) {
      res.headers.append("Set-Cookie", cookie);
    }

    return res;
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Error en handoff de sesión";
    console.error("[pcinbox-handoff]", message);
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
