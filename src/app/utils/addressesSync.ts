/**
 * Sync de domicilios entre pestañas (perfil ↔ opciones-entrega).
 * BroadcastChannel + fallback storage event (otros orígenes/contextos).
 */

export const ADDRESSES_SYNC_CHANNEL = "pcinbox-addresses";
export const ADDRESSES_SYNC_STORAGE_KEY = "pcinbox:addresses:sync";

export type AddressesSyncReason = "create" | "update" | "archive" | "unknown";

export type AddressesSyncPayload = {
  type: "addresses:changed";
  at: number;
  reason: AddressesSyncReason;
  idAddress?: number;
};

export function notifyAddressesChanged(
  partial?: Partial<
    Pick<AddressesSyncPayload, "reason" | "idAddress">
  >,
): void {
  if (typeof window === "undefined") return;

  const payload: AddressesSyncPayload = {
    type: "addresses:changed",
    at: Date.now(),
    reason: partial?.reason ?? "unknown",
    ...(partial?.idAddress != null
      ? { idAddress: Number(partial.idAddress) }
      : {}),
  };

  try {
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(ADDRESSES_SYNC_CHANNEL);
      channel.postMessage(payload);
      channel.close();
    }
  } catch {
    /* ignore */
  }

  try {
    localStorage.setItem(ADDRESSES_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

export function subscribeAddressesChanged(
  handler: (payload: AddressesSyncPayload) => void,
): () => void {
  if (typeof window === "undefined") return () => {};

  let channel: BroadcastChannel | null = null;

  const onChannelMessage = (event: MessageEvent) => {
    const data = event?.data as AddressesSyncPayload | undefined;
    if (data?.type === "addresses:changed") {
      handler(data);
    }
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== ADDRESSES_SYNC_STORAGE_KEY || !event.newValue) return;
    try {
      const data = JSON.parse(event.newValue) as AddressesSyncPayload;
      if (data?.type === "addresses:changed") {
        handler(data);
      }
    } catch {
      /* ignore */
    }
  };

  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(ADDRESSES_SYNC_CHANNEL);
      channel.addEventListener("message", onChannelMessage);
    }
  } catch {
    channel = null;
  }

  window.addEventListener("storage", onStorage);

  return () => {
    try {
      channel?.removeEventListener("message", onChannelMessage);
      channel?.close();
    } catch {
      /* ignore */
    }
    window.removeEventListener("storage", onStorage);
  };
}
