"use client";

import { Alert, Button } from "@mui/material";
import useDeliveryReconfiguration from "../../hooks/useDeliveryReconfiguration";

type DeliveryReconfigAlertProps = {
  className?: string;
};

export default function DeliveryReconfigAlert({
  className = "w-[90%] mx-auto my-3",
}: DeliveryReconfigAlertProps) {
  const { needsWarning, warningMessage, goToDeliveryOptions } =
    useDeliveryReconfiguration();

  if (!needsWarning) return null;

  return (
    <Alert
      severity="warning"
      className={className}
      data-cy="delivery-reconfig-alert"
      action={
        <Button
          color="inherit"
          size="small"
          onClick={() => goToDeliveryOptions()}
          data-cy="delivery-reconfig-action"
        >
          Configurar entrega
        </Button>
      }
    >
      {warningMessage}
    </Alert>
  );
}
