/**
 * Configuración centralizada de URLs y variables públicas.
 * En desarrollo usa localhost si no hay .env.local / .env.production.
 */

const nodeEnvLabel = process.env.NEXT_PUBLIC_NODE_ENV?.trim() || (process.env.NODE_ENV !== "production" ? "local" : "prod");
const IS_LOCAL = nodeEnvLabel === "local";
/** local / qa: ambientes no productivos (banner de prueba). */
export const isTestEnvironment =
  nodeEnvLabel === "local" || nodeEnvLabel === "qa";

const DEV_DEFAULTS = {
  API_URL: "http://localhost:8000/api/v1",
  API_URL_PROVEEDOR: "http://localhost:8001/api/v1",
  API_URL_PAGOS: "http://localhost:8009/api/v1",
  SOCKET_PROVEEDOR: "http://localhost:8001",
  SOCKET_PAGOS: "http://localhost:8009",
  SOCKET_CRON: "http://localhost:9000",
  NEXTAUTH_URL: "http://localhost:3000",
  NODE_ENV_LABEL: "local",
} as const;

const PROD_FALLBACKS = {
  API_URL_PROVEEDOR:
    "https://server-proveedores-a69933baa01a.herokuapp.com/api/v1",
} as const;

function getEnv(value: string | undefined, devDefault: string): string {
  if (value && value.trim()) return value.trim();
  if (IS_LOCAL) return devDefault;
  return "";
}

function getEnvWithProdFallback(
  value: string | undefined,
  devDefault: string,
  prodFallback?: string,
): string {
  if (value && value.trim()) return value.trim();
  if (IS_LOCAL) return devDefault;
  return prodFallback ?? "";
}

export const publicEnv = {
  apiUrl: getEnv(process.env.NEXT_PUBLIC_API_URL, DEV_DEFAULTS.API_URL),
  apiUrlProveedor: getEnvWithProdFallback(
    process.env.NEXT_PUBLIC_API_URL_PROVEEDOR,
    DEV_DEFAULTS.API_URL_PROVEEDOR,
    PROD_FALLBACKS.API_URL_PROVEEDOR,
  ),
  apiUrlPagos: getEnv(
    process.env.NEXT_PUBLIC_API_URL_PAGOS,
    DEV_DEFAULTS.API_URL_PAGOS,
  ),
  socketProveedor: getEnv(
    process.env.NEXT_PUBLIC_SOCKET_PROVEEDOR,
    DEV_DEFAULTS.SOCKET_PROVEEDOR,
  ),
  socketPagos: getEnv(
    process.env.NEXT_PUBLIC_SOCKET_PAGOS,
    DEV_DEFAULTS.SOCKET_PAGOS,
  ),
  socketCron: getEnv(
    process.env.NEXT_PUBLIC_SOCKET_CRON,
    DEV_DEFAULTS.SOCKET_CRON,
  ),
  nodeEnvLabel,
  keyJwt: process.env.NEXT_PUBLIC_KEY_JWT?.trim() || "",
  googleClientId:
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || process.env.GOOGLE_CLIENT_ID?.trim() || "",
  googleClientSecret:
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() || "",
  nextAuthSecret:
    process.env.NEXTAUTH_SECRET?.trim() || process.env.NEXT_PUBLIC_NEXTAUTH_SECRET?.trim() || "",
  nextAuthUrl: IS_LOCAL
    ? DEV_DEFAULTS.NEXTAUTH_URL
    : process.env.NEXTAUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_NEXTAUTH_URL?.trim() ||
    "",
};

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(publicEnv.googleClientId && publicEnv.googleClientSecret);
}
