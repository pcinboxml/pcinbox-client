/** Pool de emojis Halloween para acentos de UI (tema naranja). */
export const HALLOWEEN_ICONS = [
  "🎃",
  "👻",
  "🧙",
  "🧙‍♀️",
  "🧟",
  "🦇",
  "🕷️",
  "💀",
  "🍬",
  "🕸️",
  "🌙",
  "🐈‍⬛",
  "🧛",
  "😈",
] as const;

export type HalloweenIcon = (typeof HALLOWEEN_ICONS)[number];

/** Hash estable → mismo ícono por seed (botón/label) en la sesión de build/cliente. */
export function pickHalloweenIcon(seed: string): HalloweenIcon {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return HALLOWEEN_ICONS[h % HALLOWEEN_ICONS.length];
}
