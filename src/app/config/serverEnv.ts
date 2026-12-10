/**
 * Secretos solo para código de servidor (Route Handlers / NextAuth).
 * Nunca importar desde componentes "use client".
 */

function read(name: string): string {
  return process.env[name]?.trim() || "";
}

export const serverEnv = {
  /** Secreto compartido con pcinbox-server para /user/loginGoogle (solo servidor). */
  googleLoginSecret: read("GOOGLE_LOGIN_SECRET"),
  googleClientId:
    read("GOOGLE_CLIENT_ID") || read("NEXT_PUBLIC_GOOGLE_CLIENT_ID"),
  googleClientSecret: read("GOOGLE_CLIENT_SECRET"),
  nextAuthSecret: read("NEXTAUTH_SECRET"),
  assemblyAuthorizedEmail: read("ASSEMBLY_AUTHORIZED_EMAIL"),
  assemblyPassword: read("ASSEMBLY_PASSWORD"),
};
