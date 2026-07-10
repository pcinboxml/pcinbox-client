"use client";

import { useCallback, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  MdAutorenew,
  MdCheckCircle,
  MdError,
  MdInfo,
  MdWarningAmber,
} from "react-icons/md";
import {
  lockPageScroll,
  restorePageScrollPosition,
} from "./modalScrollLock";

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
  const scrollBeforeOpenRef = useRef(0);
  const wasOpenRef = useRef(false);

  useLayoutEffect(() => {
    if (isOpen) {
      const container = document.getElementById("scroll-container");
      scrollBeforeOpenRef.current = container?.scrollTop ?? window.scrollY;
      wasOpenRef.current = true;
      return lockPageScroll();
    }

    if (!wasOpenRef.current) return;

    const scrollTop = scrollBeforeOpenRef.current;
    const restore = () => restorePageScrollPosition(scrollTop);

    restore();
    requestAnimationFrame(() => {
      restore();
      requestAnimationFrame(restore);
    });
    window.setTimeout(restore, 0);

    return undefined;
  }, [isOpen]);

  const handleClose = useCallback(() => {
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
        className="absolute inset-0 bg-black/50"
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
        className={`relative z-10 flex flex-col w-full ${panelWidth} max-h-[min(90vh,720px)]`}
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
          <div className="shrink-0 flex flex-wrap justify-center gap-3 px-5 py-4 border-t border-gray-200">
            <button
              type="button"
              onClick={handleClose}
              disabled={confirmLoading}
              className="min-h-[42px] min-w-[112px] px-5 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-600 text-[0.95rem] cursor-pointer disabled:opacity-60"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => void onConfirm?.()}
              disabled={confirmLoading}
              className="min-h-[42px] min-w-[140px] px-5 py-2.5 rounded-lg border-0 bg-[#bb3d4b] text-white font-bold text-[0.95rem] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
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
    </div>
  );

  return createPortal(modalNode, document.body);
};

export default ModalComponent;
