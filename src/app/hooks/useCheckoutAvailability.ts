"use client";

import { useMemo } from "react";
import useService from "../services/useService";
import {
  buildCheckoutAvailabilityAlertMessage,
  canCompleteCheckoutPayment,
  checkoutAvailabilitySignature,
  getCheckoutAvailabilityIssues,
} from "../utils/checkoutAvailability.utils";

export default function useCheckoutAvailability() {
  const { productsToShow } = useService();

  const issues = useMemo(
    () => getCheckoutAvailabilityIssues(productsToShow),
    [productsToShow],
  );

  const canPay = useMemo(
    () => canCompleteCheckoutPayment(productsToShow),
    [productsToShow],
  );

  const alertMessage = useMemo(
    () => buildCheckoutAvailabilityAlertMessage(productsToShow),
    [productsToShow],
  );

  const signature = useMemo(
    () => checkoutAvailabilitySignature(productsToShow),
    [productsToShow],
  );

  return {
    issues,
    canPay,
    alertMessage,
    signature,
    productsToShow,
  };
}
