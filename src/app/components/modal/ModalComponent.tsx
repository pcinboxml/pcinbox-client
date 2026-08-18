"use client";

import { useCallback, useLayoutEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  MdCheckCircle,
  MdError,
  MdInfo,
  MdWarningAmber,
} from "react-icons/md";
import { lockPageScroll } from "./modalScrollLock";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";
import { useBeforeUnloadGuard } from "@/app/hooks/useBeforeUnloadGuard";

type ModalType = "success" | "error" | "warning" | "info";

const ModalComponent = ({
  isOpen,
  onClose,
  type = "success",
  title,
  message,
  children,
  onConfirm,
  showActions = true,
  confirmLabel = "Aceptar",
  cancelLabel = "Cancelar",
  confirmLoading = false,
  compact = false,
  preventClose = false,
  source,
}: {
  isOpen: boolean;
  onClose: () => void;
  type: ModalType;
  title: string;
  message: any;
  children?: React.ReactNode;
  onConfirm: () => void | Promise<void>;
  showActions?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmLoading?: boolean;
  compact?: boolean;
  preventClose?: boolean;
  source?: string;
}) => {
  const [showConfirmClose, setShowConfirmClose] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const confirmingRef = useRef(false);
  const isConfirmPending = confirmLoading || isConfirming;
  /** Petición o proceso bloqueante: no X, no backdrop, no cancelar. */
  const isBusy = preventClose || isConfirmPending;

  useBeforeUnloadGuard(
    isOpen && isBusy,
    "Hay una operación en curso. Si sales ahora, puede no completarse.",
  );

  // Al abrir el modal: bloquea el scroll y guarda la función de cleanup.
  // Al cerrar (isOpen → false): React ejecuta el cleanup de forma sincrónica
  // dentro del mismo commit, antes del siguiente paint — sin condición de
  // carrera ni llamadas duplicadas a restorePageScrollPosition.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const unlock = lockPageScroll();
    return unlock;
  }, [isOpen]);

  const forceClose = useCallback(() => {
    if (preventClose || confirmingRef.current || confirmLoading) return;
    setShowConfirmClose(false);
    onClose();
  }, [confirmLoading, onClose, preventClose]);

  const handleClose = useCallback(() => {
    if (preventClose || confirmingRef.current || confirmLoading) return;

    if (boxRef.current) {
      const inputs = boxRef.current.querySelectorAll("input, textarea");
      let hasData = false;
      inputs.forEach((input: any) => {
        if (
          input.type !== "hidden" &&
          input.type !== "submit" &&
          input.type !== "button" &&
          input.type !== "checkbox" &&
          input.type !== "radio" &&
          input.type !== "file" &&
          !input.hasAttribute("data-ignore-confirm")
        ) {
          if (input.value && input.value.trim() !== "") {
            hasData = true;
          }
        }
      });

      if (hasData) {
        setShowConfirmClose(true);
        return;
      }
    }
    forceClose();
  }, [forceClose, preventClose, confirmLoading]);

  const handleConfirmClick = useCallback(async () => {
    if (confirmingRef.current || confirmLoading || isConfirming) return;
    confirmingRef.current = true;
    setIsConfirming(true);
    try {
      await onConfirm?.();
    } finally {
      confirmingRef.current = false;
      setIsConfirming(false);
    }
  }, [confirmLoading, isConfirming, onConfirm]);

  if (!isOpen || typeof document === "undefined") return null;

  const isCustomBody = typeof message !== "string";
  const hasNestedContent = isCustomBody || Boolean(children);
  const useCompactLayout = compact || hasNestedContent;
  const iconSize = useCompactLayout ? 36 : 44;
  const isFormModal =
    Boolean(children) || /domicilio|sucursal/i.test(String(title || ""));
  const isContentModal = hasNestedContent && !showActions;
  const useOuterFrameClose = isContentModal && !title;
  const useToolbarHeader =
    Boolean(title) && (isFormModal || hasNestedContent) && !useOuterFrameClose;
  const canDismiss = !isBusy;

  const panelWidth = isFormModal
    ? "max-w-[540px]"
    : hasNestedContent && !showActions
      ? "max-w-[560px]"
      : "max-w-[440px]";

  const closeButtonClassName = useOuterFrameClose
    ? "flex items-center justify-center w-7 h-7 shrink-0 rounded-md text-gray-600 border-0 bg-transparent cursor-pointer hover:bg-black/10 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
    : "flex items-center justify-center w-8 h-8 shrink-0 rounded-full bg-[#bb3d4b] text-white border-0 cursor-pointer hover:bg-[#a32d39] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#bb3d4b]";

  const modalNode = (
    <div
      className="fixed inset-0 z-[11000] flex items-center justify-center p-4 overflow-y-auto"
      role="presentation"
      aria-busy={isBusy || undefined}
    >
      <div
        className={`absolute inset-0 bg-black/50 animate-fade-in-overlay ${
          canDismiss ? "cursor-pointer" : "cursor-not-allowed"
        }`}
        data-cy="modal-backdrop"
        onMouseDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();
          if (!canDismiss) return;
          handleClose();
        }}
        aria-hidden="true"
      />

      <div
        ref={boxRef}
        className={`relative z-10 flex flex-col w-full ${panelWidth} max-h-[min(90vh,720px)] min-h-0 overflow-hidden animate-modal-scale my-auto`}
        style={{
          background: "#E6E6E6",
          borderRadius: "12px",
          padding: useOuterFrameClose ? "36px 14px 10px" : "10px 14px",
          border: "1px solid #d4d4d4",
          boxShadow: "0 24px 48px rgba(15, 23, 42, 0.18)",
          // Evita quedar invisible si la animación no llega a aplicarse (tests / reduced-motion).
          opacity: 1,
        }}
        role="dialog"
        aria-modal="true"
        data-cy="app-modal"
      >
        {useOuterFrameClose && canDismiss ? (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClose}
            className={`absolute top-2 right-2 z-20 ${closeButtonClassName}`}
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        ) : null}

        <div className="relative flex flex-col flex-1 min-h-0 bg-white rounded-lg overflow-hidden min-w-0">
        {useToolbarHeader ? (
          <div className="flex items-center justify-between gap-3 border-b border-gray-200 shrink-0"
            style={{ padding: "1rem 1.25rem" }}
          >
            <h2 className="m-0 text-lg font-bold text-gray-800 leading-snug">
              {title}
            </h2>
            {canDismiss ? (
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={handleClose}
                className={closeButtonClassName}
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {!useOuterFrameClose && canDismiss ? (
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={handleClose}
                className={`absolute top-3 right-3 z-10 ${closeButtonClassName}`}
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}

            {(title || !hasNestedContent) && (
              <div
                className={`shrink-0 text-center px-12 ${
                  useCompactLayout ? "pt-5 pb-2" : "pt-6 pb-3"
                }`}
              >
                {!hasNestedContent && (
                  <div className="flex justify-center mb-2">
                    {type === "info" ? (
                      <MdInfo size={iconSize} color="#bb3d4b" />
                    ) : type === "success" ? (
                      <MdCheckCircle size={iconSize} color="#16a34a" />
                    ) : type === "warning" ? (
                      <MdWarningAmber size={iconSize} color="#bb3d4b" />
                    ) : (
                      <MdError size={iconSize} color="#bb3d4b" />
                    )}
                  </div>
                )}
                {title ? (
                  <h2 className="m-0 text-xl font-bold text-gray-700">{title}</h2>
                ) : null}
              </div>
            )}
          </>
        )}

        <div
          className={`flex-1 min-h-0 ${
            // Solo los formularios (children) manejan su propio padding.
            // Mensajes JSX (p. ej. ubicación de sucursal) necesitan aire aquí.
            Boolean(children) && !showActions && source !== "session-expired"
              ? "flex flex-col overflow-hidden"
              : "overflow-y-auto overflow-x-hidden"
          }`}
          style={
            Boolean(children) && !showActions && source !== "session-expired"
              ? undefined
              : { padding: "1rem 1rem 1.15rem", boxSizing: "border-box" }
          }
        >
          {typeof message === "string" && message ? (
            <p className="text-center text-gray-500 text-[0.95rem] leading-relaxed m-0 mb-2">
              {message}
            </p>
          ) : isCustomBody ? (
            <div className="flex flex-col flex-1 min-h-0 w-full min-w-0 overflow-x-hidden">{message}</div>
          ) : null}
          {children ? (
            <div className="flex flex-col flex-1 min-h-0 w-full">{children}</div>
          ) : null}
        </div>

        {showActions && (
          <div className="shrink-0 flex flex-nowrap justify-center gap-2 sm:gap-3 px-4 sm:px-5 py-4 border-t border-gray-200">
            {Boolean(cancelLabel) && (
              <button
                type="button"
                onClick={handleClose}
                disabled={isBusy}
                data-cy="modal-cancel"
                className="flex-1 max-w-[160px] min-h-[42px] px-2 sm:px-5 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-600 text-[0.95rem] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {cancelLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleConfirmClick()}
              disabled={isBusy}
              data-cy="modal-confirm"
              className="flex-1 max-w-[160px] min-h-[42px] px-2 sm:px-5 py-2.5 rounded-lg border-0 bg-[#bb3d4b] text-white font-bold text-[0.95rem] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center"
            >
              <LoadingButtonContent loading={isConfirmPending}>
                {confirmLabel}
              </LoadingButtonContent>
            </button>
          </div>
        )}
        </div>
      </div>

      {/* Modal de confirmación de cierre secundario — no abrir/usar si hay petición */}
      {showConfirmClose && canDismiss && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 12000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            backgroundColor: "rgba(0, 0, 0, 0.6)",
          }}
          role="presentation"
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "16px",
              padding: "24px",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              width: "100%",
              maxWidth: "360px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <MdWarningAmber size={48} color="#eab308" style={{ marginBottom: "16px" }} />
            <h3 style={{ fontSize: "20px", fontWeight: "bold", color: "#1f2937", margin: "0 0 8px 0", fontFamily: "inherit" }}>
              ¿Descartar cambios?
            </h3>
            <p style={{ color: "#4b5563", margin: "0 0 24px 0", fontSize: "14px", lineHeight: "1.5", fontFamily: "inherit" }}>
              Tienes datos sin guardar. ¿Estás seguro de que deseas cerrar y perder la información?
            </p>
            <div style={{ display: "flex", gap: "12px", width: "100%", flexDirection: "row" }}>
              <button
                type="button"
                onClick={() => setShowConfirmClose(false)}
                style={{
                  flex: 1,
                  backgroundColor: "#f3f4f6",
                  color: "#374151",
                  fontWeight: "600",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                  fontFamily: "inherit",
                  fontSize: "14px",
                  transition: "background-color 0.2s"
                }}
                onMouseOver={(e) => e.currentTarget.style.backgroundColor = "#e5e7eb"}
                onMouseOut={(e) => e.currentTarget.style.backgroundColor = "#f3f4f6"}
              >
                No, volver
              </button>
              <button
                type="button"
                onClick={forceClose}
                style={{
                  flex: 1,
                  backgroundColor: "#dc2626",
                  color: "#ffffff",
                  fontWeight: "600",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                  fontFamily: "inherit",
                  fontSize: "14px",
                  transition: "background-color 0.2s",
                  boxShadow: "0 1px 2px 0 rgba(0, 0, 0, 0.05)"
                }}
                onMouseOver={(e) => e.currentTarget.style.backgroundColor = "#b91c1c"}
                onMouseOut={(e) => e.currentTarget.style.backgroundColor = "#dc2626"}
              >
                Sí, cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(modalNode, document.body);
};

export default ModalComponent;
