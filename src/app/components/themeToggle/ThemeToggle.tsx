"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  MdBolt,
  MdContrast,
  MdExpandMore,
  MdLightMode,
  MdPalette,
  MdWaterDrop,
} from "react-icons/md";
import { GiCrystalBall, GiPumpkin } from "react-icons/gi";
import { useThemeMode } from "@/app/providers/ThemeProvider";
import {
  THEME_OPTIONS,
  type ThemeName,
} from "@/app/utils/themeStorage";
import styles from "./themeToggle.module.css";

type ThemeToggleProps = {
  /** Navbar, mobile o fila con opciones (drawer) */
  variant?: "switch" | "compact" | "row";
  className?: string;
};

type MenuPos = {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
};

function ThemeGlyph({ theme, size = 15 }: { theme: ThemeName; size?: number }) {
  if (theme === "light") return <MdLightMode size={size} aria-hidden />;
  if (theme === "inverse") return <MdContrast size={size} aria-hidden />;
  if (theme === "orange") return <GiPumpkin size={size} aria-hidden />;
  if (theme === "purple") return <GiCrystalBall size={size} aria-hidden />;
  if (theme === "blue") return <MdWaterDrop size={size} aria-hidden />;
  return <MdBolt size={size} aria-hidden />;
}

export default function ThemeToggle({
  variant = "switch",
  className = "",
}: ThemeToggleProps) {
  const { theme, setTheme } = useThemeMode();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const isCompact = variant === "compact";
  const isRow = variant === "row";
  const current =
    THEME_OPTIONS.find((opt) => opt.id === theme) ?? THEME_OPTIONS[0];

  useEffect(() => {
    setMounted(true);
  }, []);

  const updateMenuPos = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuHeight = 340;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight && rect.top > spaceBelow;
    const minWidth = Math.max(rect.width, 148);
    let left = rect.left;
    if (left + minWidth > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - minWidth - 8);
    }
    setMenuPos(
      openUp
        ? {
            bottom: window.innerHeight - rect.top + gap,
            left,
            minWidth,
          }
        : {
            top: rect.bottom + gap,
            left,
            minWidth,
          },
    );
  };

  useLayoutEffect(() => {
    if (!open || isRow) return;
    updateMenuPos();
  }, [open, isRow, theme]);

  useEffect(() => {
    if (!open) return;
    const onReposition = () => {
      if (!isRow) updateMenuPos();
    };
    const onPointer = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    if (!isRow) {
      window.addEventListener("resize", onReposition);
      window.addEventListener("scroll", onReposition, true);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      if (!isRow) {
        window.removeEventListener("resize", onReposition);
        window.removeEventListener("scroll", onReposition, true);
      }
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, isRow]);

  if (isRow) {
    return (
      <div
        ref={rootRef}
        className={`${styles.rowPanel} ${styles[`tone_${theme}`]} ${className}`.trim()}
      >
        <span className={styles.rowHeading}>
          <MdPalette size={18} aria-hidden />
          Tema
        </span>
        <button
          type="button"
          className={`${styles.rowTrigger} ${open ? styles.rowTriggerOpen : ""}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-label="Elegir tema"
          title={`Tema: ${current.label}`}
          onClick={() => setOpen((v) => !v)}
        >
          <span className={styles.optionIcon}>
            <ThemeGlyph theme={theme} size={18} />
          </span>
          <span className={styles.optionText}>{current.label}</span>
          <MdExpandMore
            size={20}
            className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`}
            aria-hidden
          />
        </button>
        {open ? (
          <div
            id={listId}
            className={styles.rowOptions}
            role="listbox"
            aria-label="Temas disponibles"
          >
            {THEME_OPTIONS.map((opt) => {
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`${styles.rowOption} ${styles[`opt_${opt.id}`]} ${active ? styles.optionActive : ""}`}
                  onClick={() => {
                    setTheme(opt.id);
                    setOpen(false);
                  }}
                >
                  <span className={styles.optionIcon}>
                    <ThemeGlyph theme={opt.id} size={17} />
                  </span>
                  <span className={styles.optionText}>{opt.label}</span>
                  {active ? <span className={styles.check} aria-hidden>✓</span> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  const menu =
    open && mounted && menuPos
      ? createPortal(
          <ul
            ref={menuRef}
            id={listId}
            className={`${styles.menu} ${styles.menuPortal} ${styles[`tone_${theme}`]}`}
            role="listbox"
            aria-label="Temas disponibles"
            style={{
              top: menuPos.top,
              bottom: menuPos.bottom,
              left: menuPos.left,
              minWidth: menuPos.minWidth,
            }}
          >
            {THEME_OPTIONS.map((opt) => {
              const active = theme === opt.id;
              return (
                <li key={opt.id} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`${styles.option} ${styles[`opt_${opt.id}`]} ${active ? styles.optionActive : ""}`}
                    onClick={() => {
                      setTheme(opt.id);
                      setOpen(false);
                    }}
                  >
                    <span className={styles.optionIcon}>
                      <ThemeGlyph theme={opt.id} size={15} />
                    </span>
                    <span className={styles.optionText}>{opt.label}</span>
                    {active ? (
                      <span className={styles.check} aria-hidden>✓</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>,
          document.body,
        )
      : null;

  return (
    <div
      ref={rootRef}
      className={`${styles.wrap} ${styles[`tone_${theme}`]} ${className}`.trim()}
    >
      <div className={`${styles.field} ${isCompact ? styles.fieldCompact : ""}`}>
        <button
          ref={triggerRef}
          type="button"
          className={`${styles.trigger} ${isCompact ? styles.triggerCompact : ""} ${open ? styles.triggerOpen : ""}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-label="Elegir tema"
          title={`Tema: ${current.label}`}
          onClick={() => setOpen((v) => !v)}
        >
          <span className={styles.glyph}>
            <ThemeGlyph theme={theme} size={isCompact ? 14 : 15} />
          </span>
          <span className={styles.label}>{current.shortLabel}</span>
          <MdExpandMore
            size={isCompact ? 14 : 16}
            className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`}
            aria-hidden
          />
        </button>
      </div>
      {menu}
    </div>
  );
}
