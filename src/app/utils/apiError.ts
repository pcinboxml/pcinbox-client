export function extractApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!error || typeof error !== "object") {
    return fallback;
  }

  const axiosError = error as {
    response?: {
      status?: number;
      data?: { message?: string; ok?: boolean };
    };
    message?: string;
  };

  const apiMessage = axiosError.response?.data?.message?.trim();
  if (apiMessage) {
    return apiMessage;
  }

  const status = axiosError.response?.status;
  if (status === 403) {
    return "Acceso denegado (403). Verifica que la pasarela esté corriendo en localhost:8009 y que tu sesión sea válida.";
  }

  if (status === 401) {
    return "Tu sesión expiró o el token no es válido. Vuelve a iniciar sesión.";
  }

  if (status) {
    return `${fallback} (HTTP ${status})`;
  }

  return fallback;
}
