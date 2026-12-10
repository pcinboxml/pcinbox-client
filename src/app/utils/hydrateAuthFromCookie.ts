import {
  clearGoogleAuthPending,
  fetchSessionProfile,
  persistBffSession,
  setAuthSession,
  scrubLegacyAuthLocalStorageOnce,
} from "./authStorage";

/**
 * Tras reload: cookies httpOnly (BFF / Domain) → perfil en memoria.
 * Nunca coloca JWT en JS (tampoco en local).
 */
export async function hydrateAuthFromCookie(_options?: {
  /** @deprecated Prefer completeGoogleHandoff */
  googleToken?: string | null;
  googleProfile?: {
    idUser: string | number;
    email?: string | null;
    name?: string | null;
    authGoogle?: boolean;
  };
}): Promise<boolean> {
  if (typeof window === "undefined") return false;

  scrubLegacyAuthLocalStorageOnce();

  if (_options?.googleToken) {
    const ok = await persistBffSession(_options.googleToken);
    if (!ok) return false;
    if (_options.googleProfile) {
      setAuthSession({
        idUser: _options.googleProfile.idUser,
        email: _options.googleProfile.email || "",
        name: _options.googleProfile.name || "",
        lastname: "",
        authGoogle: true,
      });
    }
    return true;
  }

  const profile = await fetchSessionProfile();
  if (!profile) return false;

  setAuthSession({
    idUser: profile.idUser,
    email: profile.email,
    name: profile.name,
    lastname: profile.lastname,
    authGoogle: profile.authGoogle,
  });

  return true;
}

/** Google → cookies httpOnly vía handoff (sin JWT al browser). */
export async function completeGoogleHandoff(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  scrubLegacyAuthLocalStorageOnce();

  try {
    const resp = await fetch("/api/auth/pcinbox-handoff", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || !json?.ok) {
      // Diagnóstico: sin esto el fallo del traspaso es invisible (la página queda en «Ingresar»).
      console.warn("[google-handoff] falló", resp.status, json?.message);
      return false;
    }

    const data = json?.data || {};
    if (!data.idUser) {
      const profile = await fetchSessionProfile();
      if (!profile) return false;
      setAuthSession({
        idUser: profile.idUser,
        email: profile.email,
        name: profile.name,
        lastname: profile.lastname,
        authGoogle: true,
      });
      clearGoogleAuthPending();
      return true;
    }

    setAuthSession({
      idUser: data.idUser,
      email: data.email || "",
      name: data.name || "",
      lastname: data.lastname || "",
      authGoogle: true,
    });
    clearGoogleAuthPending();
    return true;
  } catch (error) {
    console.warn("[google-handoff] error de red", error);
    return false;
  }
}
