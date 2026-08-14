"use client";

import { Alert, Button } from "@mui/material";
import useDeliveryReconfiguration from "../../hooks/useDeliveryReconfiguration";
import styles from "./deliveryReconfigAlert.module.css";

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
    <div className={`${styles.wrap} ${className}`.trim()}>
      <Alert
        severity="warning"
        className={styles.alert}
        data-cy="delivery-reconfig-alert"
        classes={{
          message: styles.message,
          icon: styles.icon,
        }}
      >
        <div className={styles.content}>
          <p className={styles.text}>{warningMessage}</p>
          <Button
            color="inherit"
            size="small"
            variant="outlined"
            className={styles.action}
            onClick={() => goToDeliveryOptions()}
            data-cy="delivery-reconfig-action"
          >
            Configurar entrega
          </Button>
        </div>
      </Alert>
    </div>
  );
}
