"use client";

import type { Dispatch, SetStateAction } from "react";
import { CircleAlert } from "lucide-react";

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isBlankValue(value: unknown) {
  if (value === null || value === undefined) return true;
  if (typeof value === "number") return value === 0 || Number.isNaN(value);
  return String(value).trim() === "";
}

export function invalidFieldClass(hasError: boolean) {
  return hasError ? "app-field-invalid" : "";
}

export function focusFirstInvalidField(fieldIds: string[]) {
  const firstId = fieldIds.find((id) => document.getElementById(id));
  if (!firstId) return;
  const el = document.getElementById(firstId);
  requestAnimationFrame(() => {
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el instanceof HTMLElement) {
      el.focus({ preventScroll: true });
    }
  });
}

export function FieldError({
  id,
  message,
}: {
  id: string;
  message?: string;
}) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="app-field-error">
      <CircleAlert size={16} strokeWidth={2.5} aria-hidden />
      <span>{message}</span>
    </p>
  );
}

export function showFieldErrors<T extends string>(
  errors: Partial<Record<T, string>>,
  setErrors: (next: Partial<Record<T, string>>) => void,
  fieldOrder: readonly T[],
  idMap?: Partial<Record<T, string | string[]>>,
) {
  setErrors(errors);
  const ids = fieldOrder
    .filter((key) => errors[key])
    .flatMap((key) => {
      const mapped = idMap?.[key];
      if (!mapped) return [key];
      return Array.isArray(mapped) ? mapped : [mapped];
    });
  focusFirstInvalidField(ids);
}

export function clearKeyedError<T extends string>(
  setErrors: Dispatch<SetStateAction<Partial<Record<T, string>>>>,
  key: T,
) {
  setErrors((prev) => {
    if (!prev[key]) return prev;
    const next = { ...prev };
    delete next[key];
    return next;
  });
}
