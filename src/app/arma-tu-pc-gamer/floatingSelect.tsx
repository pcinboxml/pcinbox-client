"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./[nivel]/pc-build.module.css";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function useFloatingMenu(open: boolean, onClose: () => void) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [box, setBox] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    openUp: boolean;
  } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const button = buttonRef.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const gap = 6;
      const spaceBelow = window.innerHeight - rect.bottom - gap - 12;
      const spaceAbove = rect.top - gap - 12;
      const openUp = spaceBelow < 160 && spaceAbove > spaceBelow;
      setBox({
        top: openUp ? rect.top - gap : rect.bottom + gap,
        left: rect.left,
        width: rect.width,
        maxHeight: Math.max(120, Math.min(240, openUp ? spaceAbove : spaceBelow)),
        openUp,
      });
    };
    place();
    const closeIfOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      onCloseRef.current();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", closeIfOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", closeIfOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { buttonRef, menuRef, box };
}

export function FloatSelect<T extends string>({
  name,
  value,
  options,
  onChange,
  buttonClassName,
}: {
  name: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const { buttonRef, menuRef, box } = useFloatingMenu(open, () => setOpen(false));
  const current = options.find((option) => option.value === value);

  return (
    <div className={styles.multiSelect}>
      <button
        ref={buttonRef}
        type="button"
        className={cx(styles.multiSelectButton, buttonClassName, open && styles.multiSelectOpen)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={name}
        onClick={() => setOpen((currentOpen) => !currentOpen)}
      >
        <span>{current?.label ?? ""}</span>
      </button>
      {open && box
        ? createPortal(
            <div
              ref={menuRef}
              className={styles.multiSelectMenu}
              role="listbox"
              aria-label={name}
              style={{
                top: box.top,
                left: box.left,
                width: box.width,
                maxHeight: box.maxHeight,
                transform: box.openUp ? "translateY(-100%)" : undefined,
              }}
            >
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  className={cx(styles.floatOption, option.value === value && styles.floatOptionOn)}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

export function MultiFilterSelect<T extends string | number>({
  name,
  emptyLabel,
  options,
  selected,
  onChange,
}: {
  name: string;
  emptyLabel: string;
  options: Array<{ value: T; label: string }>;
  selected: T[];
  onChange: (next: T[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const { buttonRef, menuRef, box } = useFloatingMenu(open, () => setOpen(false));
  const summary =
    selected.length === 0
      ? emptyLabel
      : options
          .filter((option) => selected.includes(option.value))
          .map((option) => option.label)
          .join(", ");

  return (
    <div className={styles.multiSelect}>
      <button
        ref={buttonRef}
        type="button"
        className={cx(styles.multiSelectButton, open && styles.multiSelectOpen)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={name}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{summary}</span>
      </button>
      {open && box
        ? createPortal(
            <div
              ref={menuRef}
              className={styles.multiSelectMenu}
              role="group"
              aria-label={name}
              style={{
                top: box.top,
                left: box.left,
                width: box.width,
                maxHeight: box.maxHeight,
                transform: box.openUp ? "translateY(-100%)" : undefined,
              }}
            >
              {options.map((option) => {
                const checked = selected.includes(option.value);
                return (
                  <label key={String(option.value)}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        onChange(
                          checked
                            ? selected.filter((item) => item !== option.value)
                            : [...selected, option.value],
                        )
                      }
                    />
                    {option.label}
                  </label>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
