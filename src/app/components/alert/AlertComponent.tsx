import React from "react";
import { CheckCircle, XCircle, AlertTriangle, Info, X } from "lucide-react";
import useAlert from "./useAlert";

type TypeAlert = "success" | "error" | "warning" | "info";

const AlertComponent = ({
  type = "info",
  title,
  message,
  idAlert,
}: {
  type: TypeAlert;
  title: string;
  message: string;
  idAlert: string;
}) => {
  const { alertRef, handleDismissAlert } = useAlert({
    idAlert,
  });

  const alertStyles = {
    success: {
      bg: "bg-green-50 border-green-200 dark:bg-emerald-950/50 dark:border-emerald-700",
      text: "text-green-800 dark:text-emerald-200",
      icon: CheckCircle,
      iconColor: "text-green-500 dark:text-emerald-400",
    },
    error: {
      bg: "bg-red-50 border-red-200 dark:bg-[linear-gradient(180deg,var(--app-brand-outline)_0%,var(--app-brand)_55%,var(--app-brand-hover)_100%)] dark:border-[var(--app-brand-outline)] dark:shadow-[0_0_22px_color-mix(in srgb, var(--app-brand) 45%, transparent)]",
      text: "text-red-800 dark:text-[var(--app-brand-ink)] dark:font-extrabold",
      icon: XCircle,
      iconColor: "text-red-500 dark:text-[var(--app-brand-ink)]",
    },
    warning: {
      bg: "bg-yellow-50 border-yellow-200 dark:bg-[linear-gradient(180deg,var(--app-brand-outline)_0%,var(--app-brand)_55%,var(--app-brand-hover)_100%)] dark:border-[var(--app-brand-outline)] dark:shadow-[0_0_22px_color-mix(in srgb, var(--app-brand) 45%, transparent)]",
      text: "text-yellow-800 dark:text-[var(--app-brand-ink)] dark:font-extrabold",
      icon: AlertTriangle,
      iconColor: "text-yellow-500 dark:text-[var(--app-brand-ink)]",
    },
    info: {
      bg: "bg-blue-50 border-blue-200 dark:bg-sky-950/45 dark:border-sky-700",
      text: "text-blue-800 dark:text-sky-100",
      icon: Info,
      iconColor: "text-blue-500 dark:text-sky-400",
    },
  };

  const currentStyle = alertStyles[type];
  const IconComponent = currentStyle.icon;

  return (
    <div
      id={idAlert}
      ref={alertRef}
      className={`border rounded-lg p-4 ${currentStyle.bg} ${currentStyle.text}`}
    >
      <div className="flex items-start">
        <IconComponent
          className={`w-5 h-5 ${currentStyle.iconColor} mt-0.5 mr-3 flex-shrink-0`}
        />

        <div className="flex-1">
          {title && <h4 className="font-semibold mb-1">{title}</h4>}
          {message && <p className="text-sm">{message}</p>}
        </div>

        <button
          onClick={handleDismissAlert}
          className={`ml-3 p-1 rounded-md hover:bg-black hover:bg-opacity-10 transition-colors ${currentStyle.iconColor}`}
          aria-label="Cerrar alerta"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default AlertComponent;
