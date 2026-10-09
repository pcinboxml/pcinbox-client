"use client";

import { useId } from "react";

type SvgProps = {
  className?: string;
  size?: number;
};

/** Íconos SVG con gradiente / glow — decoración Halloween premium. */
export function HwPumpkin({ className, size = 40 }: SvgProps) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={`p-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffb06a" />
          <stop offset="45%" stopColor="#ff6600" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <radialGradient id={`pg-${id}`} cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#ffe0b8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ff6600" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="36" rx="22" ry="20" fill={`url(#p-${id})`} />
      <ellipse cx="32" cy="36" rx="22" ry="20" fill={`url(#pg-${id})`} />
      <path
        d="M32 14c0 0-1 6 0 10"
        stroke="#166534"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <ellipse cx="32" cy="14" rx="3.5" ry="2.2" fill="#22c55e" />
      <path d="M22 34 L28 40 L22 42 Z" fill="#1c1917" opacity="0.85" />
      <path d="M42 34 L36 40 L42 42 Z" fill="#1c1917" opacity="0.85" />
      <path
        d="M24 48 Q32 54 40 48"
        stroke="#1c1917"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
        opacity="0.9"
      />
    </svg>
  );
}

export function HwBat({ className, size = 36 }: SvgProps) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 72 40"
      width={size}
      height={size * 0.55}
      className={className}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={`b-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#52525b" />
          <stop offset="100%" stopColor="#18181b" />
        </linearGradient>
      </defs>
      <path
        d="M36 18c-2 0-3.5 2-3.5 4.5S34 27 36 27s3.5-2 3.5-4.5S38 18 36 18z"
        fill={`url(#b-${id})`}
      />
      <path
        d="M32.5 20 C22 8 10 6 4 12 c6 2 10 8 12 14 4-4 10-6 16.5-6z"
        fill={`url(#b-${id})`}
      />
      <path
        d="M39.5 20 C50 8 62 6 68 12 c-6 2-10 8-12 14-4-4-10-6-16.5-6z"
        fill={`url(#b-${id})`}
      />
      <circle cx="34.2" cy="21.5" r="1.1" fill="#ff6600" />
      <circle cx="37.8" cy="21.5" r="1.1" fill="#ff6600" />
    </svg>
  );
}

export function HwGhost({ className, size = 38 }: SvgProps) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 48 60"
      width={size}
      height={size * 1.2}
      className={className}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={`g-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fafafa" />
          <stop offset="100%" stopColor="#d4d4d8" />
        </linearGradient>
      </defs>
      <path
        d="M24 4 C12 4 8 16 8 28 v22 l6-5 5 5 5-5 5 5 5-5 6 5 V28 C40 16 36 4 24 4z"
        fill={`url(#g-${id})`}
        opacity="0.92"
      />
      <circle cx="18" cy="28" r="3.2" fill="#18181b" />
      <circle cx="30" cy="28" r="3.2" fill="#18181b" />
      <ellipse cx="24" cy="38" rx="4" ry="2.2" fill="#18181b" opacity="0.35" />
    </svg>
  );
}

export function HwWeb({ className, size = 44 }: SvgProps) {
  return (
    <svg
      viewBox="0 0 80 80"
      width={size}
      height={size}
      className={className}
      aria-hidden
      focusable="false"
    >
      <path
        d="M2 2 L78 2 M2 2 L2 78 M2 2 L58 58 M2 20 Q30 30 58 58 M2 40 Q24 46 58 58 M20 2 Q30 30 58 58 M40 2 Q46 24 58 58"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M10 10 Q24 16 32 32 Q16 24 10 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.55"
      />
    </svg>
  );
}

export function HwSpider({ className, size = 28 }: SvgProps) {
  return (
    <svg
      viewBox="0 0 48 40"
      width={size}
      height={size * 0.85}
      className={className}
      aria-hidden
      focusable="false"
    >
      <ellipse cx="24" cy="22" rx="7" ry="6" fill="#27272a" />
      <circle cx="24" cy="14" r="4.5" fill="#3f3f46" />
      <circle cx="22" cy="13" r="1" fill="#ff6600" />
      <circle cx="26" cy="13" r="1" fill="#ff6600" />
      <path
        d="M17 18 C8 10 4 8 2 10 M17 22 C6 22 3 26 2 30 M17 26 C8 32 5 34 4 36 M31 18 C40 10 44 8 46 10 M31 22 C42 22 45 26 46 30 M31 26 C40 32 43 34 44 36"
        fill="none"
        stroke="#27272a"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HwSkull({ className, size = 34 }: SvgProps) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 48 52"
      width={size}
      height={size}
      className={className}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={`s-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f4f4f5" />
          <stop offset="100%" stopColor="#a1a1aa" />
        </linearGradient>
      </defs>
      <ellipse cx="24" cy="22" rx="16" ry="15" fill={`url(#s-${id})`} />
      <rect x="16" y="34" width="16" height="10" rx="2" fill={`url(#s-${id})`} />
      <ellipse cx="17" cy="22" rx="4" ry="5" fill="#18181b" />
      <ellipse cx="31" cy="22" rx="4" ry="5" fill="#18181b" />
      <path d="M22 30 h4 v4 h-4z" fill="#18181b" opacity="0.7" />
      <path
        d="M18 40 v4 M24 40 v4 M30 40 v4"
        stroke="#18181b"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HwMoon({ className, size = 32 }: SvgProps) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={className}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={`m-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path
        d="M30 6a18 18 0 1 0 12 28 A14 14 0 0 1 30 6z"
        fill={`url(#m-${id})`}
      />
    </svg>
  );
}

export function HwCandy({ className, size = 30 }: SvgProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={className}
      aria-hidden
      focusable="false"
    >
      <path d="M8 18 L2 12 L10 10 L14 16 Z" fill="#fb7185" />
      <path d="M40 30 L46 36 L38 38 L34 32 Z" fill="#38bdf8" />
      <rect
        x="12"
        y="18"
        width="24"
        height="12"
        rx="6"
        transform="rotate(-35 24 24)"
        fill="#f472b6"
      />
      <path
        d="M16 28 Q24 20 32 20"
        stroke="#fff"
        strokeWidth="2"
        fill="none"
        opacity="0.5"
        transform="rotate(-35 24 24)"
      />
    </svg>
  );
}

export type HalloweenSvgKind =
  | "pumpkin"
  | "bat"
  | "ghost"
  | "web"
  | "spider"
  | "skull"
  | "moon"
  | "candy";

const KIND_ORDER: HalloweenSvgKind[] = [
  "pumpkin",
  "bat",
  "ghost",
  "web",
  "spider",
  "skull",
  "moon",
  "candy",
];

export function pickHalloweenSvgKind(seed: string): HalloweenSvgKind {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return KIND_ORDER[h % KIND_ORDER.length];
}

export function HalloweenSvgByKind({
  kind,
  className,
  size,
}: {
  kind: HalloweenSvgKind;
  className?: string;
  size?: number;
}) {
  switch (kind) {
    case "pumpkin":
      return <HwPumpkin className={className} size={size} />;
    case "bat":
      return <HwBat className={className} size={size} />;
    case "ghost":
      return <HwGhost className={className} size={size} />;
    case "web":
      return <HwWeb className={className} size={size} />;
    case "spider":
      return <HwSpider className={className} size={size} />;
    case "skull":
      return <HwSkull className={className} size={size} />;
    case "moon":
      return <HwMoon className={className} size={size} />;
    case "candy":
      return <HwCandy className={className} size={size} />;
    default:
      return <HwPumpkin className={className} size={size} />;
  }
}
