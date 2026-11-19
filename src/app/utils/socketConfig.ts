import { publicEnv } from "@/app/config/env";

/** URL del socket de proveedores (stock, reservas, etc.). */
export function getSocketProveedorUrl(): string | null {
  return publicEnv.socketProveedor || null;
}

/** URL del socket del cron Dico/Tech (precio y stock FTP). */
export function getSocketCronUrl(): string | null {
  return publicEnv.socketCron || null;
}

/** URL del socket de pasarela de pagos (órdenes, stock post-pago). */
export function getSocketPagosUrl(): string | null {
  return publicEnv.socketPagos || null;
}

/** Opciones de socket.io-client (tipos locales: @types v1 choca con el cliente v4). */
export type SocketClientOptions = {
  transports?: string[];
  upgrade?: boolean;
  reconnection?: boolean;
  reconnectionAttempts?: number;
  reconnectionDelay?: number;
  reconnectionDelayMax?: number;
  timeout?: number;
};

/**
 * Con PM2 cluster (≥2 workers), el polling de Engine.IO hace 400
 * ("Session ID unknown") si el sid cae en otro worker.
 * WebSocket evita sticky sessions; el Redis Adapter sigue haciendo falta
 * para que io.emit llegue entre instancias.
 */
export function getSocketClientOptions(
  overrides: SocketClientOptions = {},
): SocketClientOptions {
  const isDev = process.env.NODE_ENV === "development";

  return {
    transports: ["websocket"],
    upgrade: false,
    reconnection: true,
    reconnectionAttempts: isDev ? 3 : Infinity,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 8000,
    timeout: 15000,
    ...overrides,
  };
}
