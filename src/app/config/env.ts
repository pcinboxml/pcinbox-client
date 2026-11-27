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

/** URLs reales de backends (server / NextAuth / BFF). */
const backendApiUrl = getEnv(process.env.NEXT_PUBLIC_API_URL, DEV_DEFAULTS.API_URL);
const backendApiUrlProveedor = getEnvWithProdFallback(
  process.env.NEXT_PUBLIC_API_URL_PROVEEDOR,
  DEV_DEFAULTS.API_URL_PROVEEDOR,
  PROD_FALLBACKS.API_URL_PROVEEDOR,
);
const backendApiUrlPagos = getEnv(
  process.env.NEXT_PUBLIC_API_URL_PAGOS,
  DEV_DEFAULTS.API_URL_PAGOS,
);

/**
 * Browser: siempre BFF same-origin → JWT solo en cookie httpOnly (también en local).
 * Server components / Route Handlers: usan backend* reales.
 */
export const bffBrowserPaths = {
  server: "/api/bff/server",
  pagos: "/api/bff/pagos",
  proveedores: "/api/bff/proveedores",
} as const;

export const publicEnv = {
  /** Backend real (no usar desde axios del browser; preferir bffBrowserPaths). */
  apiUrl: backendApiUrl,
  apiUrlProveedor: backendApiUrlProveedor,
  apiUrlPagos: backendApiUrlPagos,
  /** BaseURL axios/browser. */
  browserApiUrl: bffBrowserPaths.server,
  browserApiUrlPagos: bffBrowserPaths.pagos,
  browserApiUrlProveedor: bffBrowserPaths.proveedores,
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
  // Solo client ID es público. Secretos OAuth/JWT van server-only (ver serverEnv).
  googleClientId:
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ||
    process.env.GOOGLE_CLIENT_ID?.trim() ||
    "",
  nextAuthSecret: process.env.NEXTAUTH_SECRET?.trim() || "",
  nextAuthUrl: IS_LOCAL
    ? DEV_DEFAULTS.NEXTAUTH_URL
    : process.env.NEXTAUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_NEXTAUTH_URL?.trim() ||
    "",
};

/** @deprecated Usar isGoogleAuthEnabled (client) o getGoogleOAuthConfig (server). */
export function isGoogleOAuthConfigured(): boolean {
  return Boolean(publicEnv.googleClientId);
}
