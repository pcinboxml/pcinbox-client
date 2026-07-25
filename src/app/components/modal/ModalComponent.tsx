"use client";

import { useCallback, useLayoutEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  MdAutorenew,
  MdCheckCircle,
  MdError,
  MdInfo,
  MdWarningAmber,
} from "react-icons/md";
import { lockPageScroll } from "./modalScrollLock";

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
}) => {
  const [showConfirmClose, setShowConfirmClose] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Al abrir el modal: bloquea el scroll y guarda la función de cleanup.
  // Al cerrar (isOpen → false): React ejecuta el cleanup de forma sincrónica
  // dentro del mismo commit, antes del siguiente paint — sin condición de
  // carrera ni llamadas duplicadas a restorePageScrollPosition.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const unlock = lockPageScroll();
    return unlock;
  }, [isOpen]);

  const handleClose = useCallback(() => {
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
          input.type !== "file"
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
  }, [onClose]);

  const forceClose = useCallback(() => {
    setShowConfirmClose(false);
    onClose();
  }, [onClose]);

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

  const panelWidth = isFormModal
    ? "max-w-[540px]"
    : hasNestedContent && !showActions
      ? "max-w-[560px]"
      : "max-w-[440px]";

  const closeButtonClassName = useOuterFrameClose
    ? "flex items-center justify-center w-7 h-7 shrink-0 rounded-md text-gray-600 border-0 bg-transparent cursor-pointer hover:bg-black/10 hover:text-gray-900"
    : "flex items-center justify-center w-8 h-8 shrink-0 rounded-full bg-[#bb3d4b] text-white border-0 cursor-pointer hover:bg-[#a32d39]";

  const modalNode = (
    <div
      className="fixed inset-0 z-[11000] flex items-center justify-center p-4"
      role="presentation"
    >
      <div
        className="absolute inset-0 bg-black/50 animate-fade-in-overlay"
        onMouseDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();
          handleClose();
        }}
        aria-hidden="true"
      />

      <div
        ref={boxRef}
        className={`relative z-10 flex flex-col w-full ${panelWidth} max-h-[min(90vh,720px)] animate-modal-scale`}
        style={{
          background: "#E6E6E6",
          borderRadius: "12px",
          padding: useOuterFrameClose ? "36px 14px 10px" : "10px 14px",
          border: "1px solid #d4d4d4",
          boxShadow: "0 24px 48px rgba(15, 23, 42, 0.18)",
        }}
        role="dialog"
        aria-modal="true"
      >
        {useOuterFrameClose ? (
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

        <div className="relative flex flex-col flex-1 min-h-0 bg-white rounded-lg overflow-hidden">
        {useToolbarHeader ? (
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-200 shrink-0">
            <h2 className="m-0 text-lg font-bold text-gray-800 leading-snug">
              {title}
            </h2>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleClose}
              className={closeButtonClassName}
              aria-label="Cerrar modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            {!useOuterFrameClose ? (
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
            hasNestedContent && !showActions
              ? "flex flex-col overflow-hidden"
              : "overflow-y-auto px-5 py-3"
          }`}
        >
          {typeof message === "string" && message ? (
            <p className="text-center text-gray-500 text-[0.95rem] leading-relaxed m-0 mb-2">
              {message}
            </p>
          ) : isCustomBody ? (
            <div className="flex flex-col flex-1 min-h-0 w-full">{message}</div>
          ) : null}
          {children}
        </div>

        {showActions && (
          <div className="shrink-0 flex flex-nowrap justify-center gap-2 sm:gap-3 px-4 sm:px-5 py-4 border-t border-gray-200">
            {Boolean(cancelLabel) && (
              <button
                type="button"
                onClick={handleClose}
                disabled={confirmLoading}
                className="flex-1 max-w-[160px] min-h-[42px] px-2 sm:px-5 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-600 text-[0.95rem] cursor-pointer disabled:opacity-60"
              >
                {cancelLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => void onConfirm?.()}
              disabled={confirmLoading}
              className="flex-1 max-w-[160px] min-h-[42px] px-2 sm:px-5 py-2.5 rounded-lg border-0 bg-[#bb3d4b] text-white font-bold text-[0.95rem] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {confirmLoading ? (
                <MdAutorenew size={18} className="the-spinner" />
              ) : (
                confirmLabel
              )}
            </button>
          </div>
        )}
        </div>
      </div>

      {/* Modal de confirmacin de cierre secundario */}
      {showConfirmClose && (
        <div
          className="fixed inset-0 z-[12000] flex items-center justify-center p-4 bg-black/60 animate-fade-in-overlay"
          role="presentation"
        >
          <div
            className="bg-white rounded-xl p-6 shadow-2xl flex flex-col items-center text-center max-w-[360px] animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <MdWarningAmber size={48} color="#eab308" className="mb-4" />
            <h3 className="text-xl font-bold text-gray-800 m-0 mb-2">
              ¿Descartar cambios?
            </h3>
            <p className="text-gray-600 m-0 mb-6 text-sm leading-relaxed">
              Tienes datos sin guardar. ¿Estás seguro de que deseas cerrar y perder la información?
            </p>
            <div className="flex gap-3 w-full">
              <button
                type="button"
                onClick={() => setShowConfirmClose(false)}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-2.5 rounded-lg border-0 cursor-pointer transition-colors"
              >
                No, volver
              </button>
              <button
                type="button"
                onClick={forceClose}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2.5 rounded-lg border-0 cursor-pointer transition-colors shadow-sm"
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
