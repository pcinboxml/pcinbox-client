"use client";

import { Alert } from "@mui/material";
import useCheckoutAvailability from "../../hooks/useCheckoutAvailability";

type CheckoutAvailabilityAlertProps = {
  className?: string;
};

export default function CheckoutAvailabilityAlert({
  className = "w-[90%] mx-auto my-3",
}: CheckoutAvailabilityAlertProps) {
  const { canPay, alertMessage } = useCheckoutAvailability();

  if (canPay || !alertMessage) return null;

  return (
    <Alert
      severity="error"
      className={className}
      data-cy="checkout-availability-alert"
    >
      <div style={{ whiteSpace: "pre-line" }}>{alertMessage}</div>
    </Alert>
  );
}
