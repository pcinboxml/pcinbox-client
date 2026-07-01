"use client";

import { useEffect } from "react";
import { useTheContext } from "../services/globalContext";

export type ShipmentStatusPayload = {
  idShipment: number;
  idOrder: number;
  status: string;
};

export default function useShipmentStatusSocket(
  onUpdate: (data: ShipmentStatusPayload) => void,
) {
  const { socketPagos, hasToken, socketPagosReady } = useTheContext();

  useEffect(() => {
    if (!hasToken || !socketPagosReady || !socketPagos.current) return;

    const socket = socketPagos.current;
    const handler = (data: ShipmentStatusPayload) => onUpdate(data);

    socket.on("changeStatusShipment", handler);
    return () => {
      socket.off("changeStatusShipment", handler);
    };
  }, [hasToken, socketPagosReady, onUpdate, socketPagos]);
}
