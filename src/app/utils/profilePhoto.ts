import { getAuthUserId } from "./authStorage";

const PROFILE_PHOTO_CACHE_PREFIX = "profilePhotoUrl_";

/** Sube al borrar la foto para descartar un getPhotoUser que aún no respondió. */
let profilePhotoEpoch = 0;

export function invalidateProfilePhotoFetches(): void {
  profilePhotoEpoch += 1;
}

export function getProfilePhotoEpoch(): number {
  return profilePhotoEpoch;
}

function isImageKitPhotoUrl(url: string): boolean {
  return url.includes("ik.imagekit.io");
}

export function getCachedProfilePhotoUrl(userId?: string | null): string {
  if (!userId || typeof window === "undefined") return "";
  return localStorage.getItem(`${PROFILE_PHOTO_CACHE_PREFIX}${userId}`)?.trim() || "";
}

export function setCachedProfilePhotoUrl(
  userId: string | number,
  url: string,
): void {
  if (typeof window === "undefined") return;

  const trimmed = url?.trim() || "";
  const key = `${PROFILE_PHOTO_CACHE_PREFIX}${userId}`;

  if (trimmed && isImageKitPhotoUrl(trimmed)) {
    localStorage.setItem(key, trimmed);
    return;
  }

  localStorage.removeItem(key);
}

export function clearCachedProfilePhotoUrl(userId?: string | null): void {
  if (!userId || typeof window === "undefined") return;
  localStorage.removeItem(`${PROFILE_PHOTO_CACHE_PREFIX}${userId}`);
}

/** Avatar por defecto (gris) cuando no hay foto propia en el sistema. */
export const DEFAULT_PROFILE_PHOTO_URL = "/user.jpeg";

/**
 * Resuelve la URL de avatar: foto propia (ImageKit estado/caché) o placeholder gris.
 * Nunca usa la foto de Google; si el usuario no subió foto, siempre `/user.jpeg`.
 */
export function resolveProfilePhotoUrl(
  imageKitUrl: string,
  options?: {
    /** @deprecated Ya no se usa; se mantiene por compatibilidad de llamadas. */
    googleImageUrl?: string | null;
    sessionEmail?: string | null;
    userId?: string | null;
  },
): string {
  const userId = options?.userId ?? getAuthUserId();
  const customPhoto =
    imageKitUrl?.trim() || getCachedProfilePhotoUrl(userId);

  if (customPhoto) return customPhoto;

  return DEFAULT_PROFILE_PHOTO_URL;
}

export function isAuthGoogleSession(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("authGoogle") === "true";
}
