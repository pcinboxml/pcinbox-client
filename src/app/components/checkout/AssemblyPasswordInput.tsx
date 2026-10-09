"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const AssemblyPasswordInput = ({
  onConfirm,
  inputId = "assembly-pwd-input",
  error,
}: {
  onConfirm?: () => void;
  inputId?: string;
  error?: string | null;
}) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="flex min-w-[200px] max-w-[240px] flex-col gap-1">
      <label
        htmlFor={inputId}
        className="text-xs font-semibold uppercase tracking-wide text-[#666666] dark:text-zinc-300"
      >
        Contraseña ensamble
      </label>
      <div className="relative">
        <input
          type={showPassword ? "text" : "password"}
          id={inputId}
          className="w-full rounded border border-gray-300 dark:border-zinc-600 bg-[var(--app-input-bg)] p-2 pr-11 text-sm text-[var(--app-text)] outline-none focus:border-[var(--app-brand)]"
          placeholder="Contraseña..."
          data-ignore-confirm="true"
          onKeyDown={(event) => {
            if (event.key === "Enter" && onConfirm) {
              event.preventDefault();
              onConfirm();
            }
          }}
        />
        <button
          type="button"
          onClick={() => setShowPassword((current) => !current)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center border-0 bg-transparent text-gray-500 dark:text-zinc-400 hover:text-gray-700"
          aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-pressed={showPassword}
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error ? (
        <p className="m-0 text-xs leading-snug text-[var(--app-brand)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
};

export default AssemblyPasswordInput;
