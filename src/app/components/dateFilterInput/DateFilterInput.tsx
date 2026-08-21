"use client";

import {
  type ChangeEvent,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  useRef,
} from "react";

type DateFilterInputProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  "aria-label"?: string;
};

/**
 * input[type=date] usable en drawers/móviles:
 * - showPicker() al tocar (WebKit/Chromium)
 * - stopPropagation en pointerdown (evita captura del drawer)
 */
export default function DateFilterInput({
  id,
  value,
  onChange,
  className,
  "aria-label": ariaLabel,
}: DateFilterInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const openNativePicker = () => {
    const el = inputRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === "function") {
        el.showPicker();
      }
    } catch {
      // NotAllowedError / navegadores sin soporte
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLInputElement>) => {
    event.stopPropagation();
  };

  const handleClick = (event: MouseEvent<HTMLInputElement>) => {
    event.stopPropagation();
    openNativePicker();
  };

  const handleFocus = (_event: FocusEvent<HTMLInputElement>) => {
    openNativePicker();
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
  };

  return (
    <input
      ref={inputRef}
      id={id}
      type="date"
      className={className}
      aria-label={ariaLabel}
      value={value}
      onChange={handleChange}
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      onFocus={handleFocus}
    />
  );
}
