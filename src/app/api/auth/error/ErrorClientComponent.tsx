"use client";

import Link from "next/link";
import { useSafeSearchParams } from "@/app/hooks/useSafeSearchParams";

type AuthErrorCopy = {
  title: string;
  message: string;
  hint?: string;
};

const AUTH_ERROR_MESSAGES: Record<string, AuthErrorCopy> = {
  AccessDenied: {
    title: "Acceso denegado",
    message:
      "Google no autorizó el inicio de sesión o cancelaste el proceso.",
    hint: "Intenta de nuevo o usa tu correo y contraseña de PCInBOX.",
  },
  OAuthAccountNotLinked: {
    title: "Cuenta ya registrada",
    message:
      "Este correo ya existe con otro método de acceso (correo y contraseña).",
    hint: "Inicia sesión con tu contraseña o recupera el acceso desde «Olvidé mi contraseña».",
  },
  OAuthSignin: {
    title: "No se pudo conectar con Google",
    message: "Hubo un problema al iniciar la autenticación con Google.",
    hint: "Revisa tu conexión e inténtalo en unos minutos.",
  },
  OAuthCallback: {
    title: "Error al volver de Google",
    message: "No pudimos completar el inicio de sesión después de Google.",
    hint: "Cierra pestañas duplicadas del checkout e intenta otra vez.",
  },
  OAuthCreateAccount: {
    title: "No se pudo crear la cuenta",
    message: "Google devolvió datos incompletos para registrar tu usuario.",
    hint: "Prueba con otra cuenta de Google o regístrate con correo.",
  },
  Configuration: {
    title: "Servicio temporalmente no disponible",
    message: "La autenticación no está configurada correctamente en este momento.",
    hint: "Si el problema continúa, contáctanos por WhatsApp o correo de soporte.",
  },
  Verification: {
    title: "Enlace expirado",
    message: "El enlace de verificación ya no es válido.",
    hint: "Solicita uno nuevo desde registro o recuperación de contraseña.",
  },
  SessionRequired: {
    title: "Sesión requerida",
    message: "Debes iniciar sesión para continuar con esta acción.",
    hint: "Vuelve al checkout o al carrito e inicia sesión de nuevo.",
  },
  Callback: {
    title: "Error de autenticación",
    message: "Ocurrió un error al procesar la respuesta del proveedor.",
    hint: "Intenta iniciar sesión otra vez desde la página principal.",
  },
  Default: {
    title: "No pudimos iniciar sesión",
    message: "Ocurrió un error inesperado durante la autenticación.",
    hint: "Puedes volver al inicio e intentar con correo y contraseña.",
  },
};

function resolveAuthError(rawError: string | null): AuthErrorCopy {
  if (!rawError) {
    return AUTH_ERROR_MESSAGES.Default;
  }

  try {
    const parsed = JSON.parse(rawError);
    const code = String(parsed?.code || parsed?.error || parsed?.message || "");
    if (AUTH_ERROR_MESSAGES[code]) {
      return AUTH_ERROR_MESSAGES[code];
    }
    if (typeof parsed?.message === "string" && parsed.message.trim()) {
      return {
        title: AUTH_ERROR_MESSAGES.Default.title,
        message: parsed.message,
        hint: AUTH_ERROR_MESSAGES.Default.hint,
      };
    }
  } catch {
    if (AUTH_ERROR_MESSAGES[rawError]) {
      return AUTH_ERROR_MESSAGES[rawError];
    }
    if (rawError.trim()) {
      return {
        title: AUTH_ERROR_MESSAGES.Default.title,
        message: rawError,
        hint: AUTH_ERROR_MESSAGES.Default.hint,
      };
    }
  }

  return AUTH_ERROR_MESSAGES.Default;
}

export default function ErrorClientComponent() {
  const { get } = useSafeSearchParams();
  const rawError = get("error");
  const copy = resolveAuthError(rawError);

  return (
    <div className="checkout-auth-error">
      <div className="checkout-auth-error__card">
        <h2 className="checkout-auth-error__title">{copy.title}</h2>
        <p className="checkout-auth-error__message">{copy.message}</p>
        {copy.hint ? (
          <p className="checkout-auth-error__hint">{copy.hint}</p>
        ) : null}
        <div className="checkout-auth-error__actions">
          <Link href="/login" className="checkout-btn checkout-btn--primary">
            Ir a iniciar sesión
          </Link>
          <Link href="/principal" className="checkout-btn checkout-btn--ghost">
            Volver al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}
