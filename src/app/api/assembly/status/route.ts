import { NextResponse } from "next/server";
import { serverEnv } from "@/app/config/serverEnv";

/**
 * ¿La sesión (email en query) es la cuenta assembly autorizada?
 * No revela la contraseña.
 */
export async function GET(req: Request) {
  const email =
    new URL(req.url).searchParams.get("email")?.trim().toLowerCase() || "";
  const authorized = serverEnv.assemblyAuthorizedEmail.toLowerCase();
  const hasPassword = Boolean(serverEnv.assemblyPassword);

  return NextResponse.json({
    ok: true,
    authorized: Boolean(
      email && authorized && email === authorized && hasPassword,
    ),
  });
}
