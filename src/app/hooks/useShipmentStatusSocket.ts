"use client";

import { useEffect } from "react";
import { useTheContext } from "../services/globalContext";
import {
  subscribeShipmentStatus,
  type ShipmentStatusPayload,
} from "../utils/shipmentStatusBus";

export type { ShipmentStatusPayload };

export default function useShipmentStatusSocket(
  onUpdate: (data: ShipmentStatusPayload) => void,
) {
  const { hasToken } = useTheContext();

  useEffect(() => {
    if (!hasToken) return;
    return subscribeShipmentStatus(onUpdate);
  }, [hasToken, onUpdate]);
}
