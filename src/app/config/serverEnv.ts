/**
 * Secretos solo para código de servidor (Route Handlers / NextAuth).
 * Nunca importar desde componentes "use client".
 */

function read(name: string): string {
  return process.env[name]?.trim() || "";
}

export const serverEnv = {
  /** Firma JWT del API. Preferir KEY_JWT; no usar NEXT_PUBLIC_*. */
  keyJwt: read("KEY_JWT"),
  googleClientId:
    read("GOOGLE_CLIENT_ID") || read("NEXT_PUBLIC_GOOGLE_CLIENT_ID"),
  googleClientSecret: read("GOOGLE_CLIENT_SECRET"),
  nextAuthSecret: read("NEXTAUTH_SECRET"),
  assemblyAuthorizedEmail: read("ASSEMBLY_AUTHORIZED_EMAIL"),
  assemblyPassword: read("ASSEMBLY_PASSWORD"),
};
