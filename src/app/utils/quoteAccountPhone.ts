import { publicEnv } from "@/app/config/env";
import {
  getAuthPhone,
  getAuthToken,
  setAuthPhone,
} from "@/app/utils/authStorage";

/**
 * Teléfono de la cuenta (users.phone) para adjuntar en cotizaciones
 * cuando el modal de contacto no captura teléfono.
 */
export async function fetchAccountPhoneForQuote(): Promise<string> {
  if (typeof window === "undefined") return "";

  try {
    const cached = getAuthPhone();
    if (cached) return cached;

    const token = getAuthToken();
    const base = String(publicEnv.apiUrl || "").replace(/\/$/, "");
    if (!base) return "";

    const res = await fetch(`${base}/user/getPhone`, {
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: "no-store",
    });
    if (!res.ok) return "";

    const json = await res.json();
    const phone = String(json?.data?.phone || "").trim();
    if (phone) {
      setAuthPhone(phone);
    }
    return phone;
  } catch {
    return "";
  }
}

export function rememberAccountPhone(value: string) {
  setAuthPhone(value);
}
