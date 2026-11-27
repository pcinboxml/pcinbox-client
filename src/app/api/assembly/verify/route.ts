import { NextResponse } from "next/server";
import { serverEnv } from "@/app/config/serverEnv";

/**
 * Compara la contraseña de ensamble en servidor.
 * Nunca envía ASSEMBLY_PASSWORD al browser.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    const authorized = serverEnv.assemblyAuthorizedEmail.toLowerCase();
    const expected = serverEnv.assemblyPassword;

    if (!email || !authorized || email !== authorized || !expected) {
      return NextResponse.json({ ok: true, valid: false });
    }

    return NextResponse.json({
      ok: true,
      valid: password === expected,
    });
  } catch {
    return NextResponse.json({ ok: false, valid: false }, { status: 500 });
  }
}
