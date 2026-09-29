import { publicEnv } from "@/app/config/env";

/**
 * Teléfono de la cuenta (users.phone) para adjuntar en cotizaciones
 * cuando el modal de contacto no captura teléfono.
 */
export async function fetchAccountPhoneForQuote(): Promise<string> {
  if (typeof window === "undefined") return "";

  try {
    const cached = String(localStorage.getItem("phone") || "").trim();
    if (cached) return cached;

    const token = localStorage.getItem("token");
    if (!token || token === "null" || token === "undefined") return "";

    const base = String(publicEnv.apiUrl || "").replace(/\/$/, "");
    if (!base) return "";

    const res = await fetch(`${base}/user/getPhone`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return "";

    const json = await res.json();
    const phone = String(json?.data?.phone || "").trim();
    if (phone) {
      localStorage.setItem("phone", phone);
    }
    return phone;
  } catch {
    return "";
  }
}

export function cacheAccountPhone(phone: string | null | undefined) {
  if (typeof window === "undefined") return;
  const value = String(phone || "").trim();
  if (value) localStorage.setItem("phone", value);
  else localStorage.removeItem("phone");
}
