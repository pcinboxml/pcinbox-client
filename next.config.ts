import type { NextConfig } from "next";

const originalEmit = process.emit;
// @ts-expect-error - Override de process.emit para apagar advertencias experimentales de Node
process.emit = function (name: any, data: any, ...args: any[]): boolean {
  if (
    name === "warning" &&
    typeof data === "object" &&
    data.name === "ExperimentalWarning" &&
    data.message.includes("localStorage is not available")
  ) {
    return false;
  }
  return (originalEmit as any).apply(process, [name, data, ...args]);
};
const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
});


const nextConfig: NextConfig = {
  async headers() {
    const csp = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'self'",
      "form-action 'self'",
      // Next + libs: scripts/estilos inline necesarios; sin unsafe-eval.
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://js.stripe.com https://sdk.mercadopago.com https://openpay.s3.amazonaws.com https://www.googletagmanager.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: blob: https://ik.imagekit.io https://lh3.googleusercontent.com https://img.icons8.com https://*.googleusercontent.com https://commons.wikimedia.org https://upload.wikimedia.org",
      "font-src 'self' data: https://fonts.gstatic.com",
      "connect-src 'self' https: wss: http://localhost:* ws://localhost:*",
      "frame-src 'self' https://www.google.com https://js.stripe.com https://www.mercadopago.com.mx https://sandbox.mercadopago.com.mx https://openpay.mx https://sandbox-api.openpay.mx",
      "worker-src 'self' blob:",
    ].join("; ");

    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/sitemap.xml",
        destination: "/sitemap",
        permanent: true,
      },
    ];
  },
  images: {
    unoptimized: true,
    domains: [
      "img.icons8.com",
      "authjs.dev",
      "ik.imagekit.io",
      "lh3.googleusercontent.com",
      "commons.wikimedia.org",
      "upload.wikimedia.org",
    ],
  },
  typescript: {
    ignoreBuildErrors: false,
  },

  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SOCKET_PROVEEDOR: process.env.NEXT_PUBLIC_SOCKET_PROVEEDOR,
    NEXT_PUBLIC_API_URL_PROVEEDOR: process.env.NEXT_PUBLIC_API_URL_PROVEEDOR,
    NEXT_PUBLIC_API_URL_PAGOS: process.env.NEXT_PUBLIC_API_URL_PAGOS,
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID:
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_MEAUREMENT_ID: process.env.NEXT_PUBLIC_MEAUREMENT_ID,
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
    // GOOGLE_CLIENT_SECRET / KEY_JWT / NEXTAUTH_SECRET: solo process.env en server (no bundle).
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
    NEXTAUTH_URL:
      process.env.NEXTAUTH_URL ||
      process.env.NEXT_PUBLIC_NEXTAUTH_URL ||
      "http://localhost:3000",
    NEXT_PUBLIC_NODE_ENV: process.env.NEXT_PUBLIC_NODE_ENV,
    NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY:
      process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY,
    NEXT_PUBLIC_SOCKET_PAGOS: process.env.NEXT_PUBLIC_SOCKET_PAGOS,
    NEXT_PUBLIC_STRIPE_PUBLIC_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY,
    NEXT_PUBLIC_SOCKET_CRON: process.env.NEXT_PUBLIC_SOCKET_CRON,
  },
};

export default withBundleAnalyzer(nextConfig);
