import { publicEnv } from "@/app/config/env";
import { serverEnv } from "@/app/config/serverEnv";

/** Credenciales OAuth de Google (solo servidor / NextAuth). */
export function getGoogleOAuthConfig() {
  const clientId = serverEnv.googleClientId || publicEnv.googleClientId;
  const clientSecret = serverEnv.googleClientSecret;
  return {
    clientId,
    clientSecret,
    enabled: Boolean(clientId && clientSecret),
  };
}

/** Indica si el login con Google está disponible (cliente: solo client id). */
export function isGoogleAuthEnabled(): boolean {
  return Boolean(publicEnv.googleClientId);
}

export function isGoogleOAuthConfigured(): boolean {
  return getGoogleOAuthConfig().enabled;
}
