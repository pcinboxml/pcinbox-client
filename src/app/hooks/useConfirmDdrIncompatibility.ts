"use client";

import { useCallback } from "react";
import { useTheContext } from "../services/globalContext";
import type { DdrIncompatibility } from "../utils/componentCompatibility";
import { openDdrIncompatibilityModal } from "./openDdrIncompatibilityModal";

type ConfirmDdrOptions = {
  conflict: DdrIncompatibility;
  onConfirmContinue: () => void | Promise<void>;
  onCancel?: () => void;
};

export default function useConfirmDdrIncompatibility() {
  const { setDataModal } = useTheContext();

  const confirmDdrIncompatibility = useCallback(
    (options: ConfirmDdrOptions) => {
      openDdrIncompatibilityModal(setDataModal, options);
    },
    [setDataModal],
  );

  return { confirmDdrIncompatibility };
}
