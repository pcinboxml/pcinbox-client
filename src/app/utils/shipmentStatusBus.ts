export type ShipmentStatusPayload = {
  idShipment?: number | null;
  idOrder: number;
  status: string;
  idSale?: number | null;
  idSales?: number[] | null;
  statusChangedAt?: string | null;
};

type ShipmentStatusListener = (data: ShipmentStatusPayload) => void;

const listeners = new Set<ShipmentStatusListener>();

export function subscribeShipmentStatus(listener: ShipmentStatusListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyShipmentStatusUpdate(data: ShipmentStatusPayload) {
  listeners.forEach((listener) => listener(data));
}
