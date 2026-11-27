"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MdAutorenew } from "react-icons/md";
import { ArrowLeft } from "lucide-react";
import { useTheContext } from "../../services/globalContext";
import useService from "../../services/useService";
import { persistBffSession, setAuthSession } from "../../utils/authStorage";
import styles from "../register.module.css";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import {
  FieldError,
  invalidFieldClass,
  showFieldErrors,
} from "../../utils/formFieldValidation";
import { getRegisterDeviceId } from "../../utils/registerDeviceId";

const PENDING_EMAIL_KEY = "registerPendingEmail";

/** Evita doble submit aunque el componente se remonte a mitad de la petición. */
const confirmInFlightKeys = new Set<string>();

export default function VerifyRegisterEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { requestPost, onRouterLink } = useService();
  const { setDataModal, setHasToken, setTotalFavorites } = useTheContext();

  const emailFromQuery = (searchParams.get("email") || "").trim().toLowerCase();
  const [email, setEmail] = useState(emailFromQuery);
  const [code, setCode] = useState("");
  const [loadingConfirm, setLoadingConfirm] = useState(false);
  const [loadingResend, setLoadingResend] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendsRemaining, setResendsRemaining] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"code", string>>>(
    {},
  );
  const confirmingRef = useRef(false);
  const resendingRef = useRef(false);

  useEffect(() => {
    if (emailFromQuery) {
      setEmail(emailFromQuery);
      sessionStorage.setItem(PENDING_EMAIL_KEY, emailFromQuery);
      return;
    }
    const stored = sessionStorage.getItem(PENDING_EMAIL_KEY) || "";
    if (stored) setEmail(stored);
  }, [emailFromQuery]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  const maskedEmail = useMemo(() => {
    if (!email || !email.includes("@")) return email;
    const [user, domain] = email.split("@");
    if (user.length <= 2) return `${user[0] || "*"}***@${domain}`;
    return `${user.slice(0, 2)}***@${domain}`;
  }, [email]);

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    if (confirmingRef.current || loadingConfirm) return;

    if (!email) {
      setDataModal({
        isOpen: true,
        type: "error",
        title: "Registro incompleto",
        message: "No encontramos el correo pendiente. Vuelve a registrarte.",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => {
          setDataModal((prev) => ({ ...prev, isOpen: false }));
          onRouterLink("/register");
        },
      });
      return;
    }

    const normalizedCode = code.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(normalizedCode)) {
      showFieldErrors(
        { code: "Ingresa el código de 6 dígitos que enviamos a tu correo." },
        setFieldErrors,
        ["code"],
        { code: "register-verify-code" },
      );
      return;
    }
    setFieldErrors({});

    const flightKey = `${email}:${normalizedCode}`;
    if (confirmInFlightKeys.has(flightKey)) return;

    confirmingRef.current = true;
    confirmInFlightKeys.add(flightKey);
    setLoadingConfirm(true);

    try {
      const resp = await requestPost(
        { email, code: normalizedCode },
        "/user/register/confirm",
        { suppressErrorModal: true },
      );

      if (resp.status === 200) {
        sessionStorage.removeItem(PENDING_EMAIL_KEY);
        const data = resp?.data?.data || {};
        const token = data.token || "";
        const idUser = data.idUser;

        if (token && idUser) {
          await persistBffSession(token);
          setAuthSession({
            idUser,
            email: data.email || email,
            name: data.name || "",
            lastname: data.lastname || "",
            authGoogle: false,
          });
          setTotalFavorites(Number(data.totalFavorites || 0));
          setHasToken(true);
        }

        setDataModal({
          isOpen: true,
          type: "success",
          title: "Cuenta creada",
          message:
            "Tu correo fue verificado. Ya iniciamos tu sesión automáticamente.",
          onClose: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
            window.location.href = "/principal";
          },
          onConfirm: () => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
            window.location.href = "/principal";
          },
        });
        // Éxito: dejamos el lock activo para no reenviar el mismo código.
        return;
      }

      confirmingRef.current = false;
      confirmInFlightKeys.delete(flightKey);
      setLoadingConfirm(false);
    } catch (error: any) {
      confirmingRef.current = false;
      confirmInFlightKeys.delete(flightKey);
      setLoadingConfirm(false);
      setDataModal({
        isOpen: true,
        type: "error",
        title: "No se pudo verificar",
        message:
          error?.response?.data?.message ||
          "El código no es válido o expiró. Intenta de nuevo.",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    }
  };

  const handleResend = async () => {
    if (!email || cooldown > 0 || loadingResend || resendingRef.current) return;
    resendingRef.current = true;
    setLoadingResend(true);
    try {
      const resp = await requestPost(
        { email, deviceId: getRegisterDeviceId() },
        "/user/register/resend-code",
        { suppressErrorModal: true },
      );
      const data = resp?.data?.data;
      if (typeof data?.resendsRemaining === "number") {
        setResendsRemaining(data.resendsRemaining);
      }
      setCooldown(Number(data?.cooldownSeconds) || 60);
      setDataModal({
        isOpen: true,
        type: "success",
        title: "Código reenviado",
        message: resp?.data?.message || `Enviamos un nuevo código a ${email}`,
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } catch (error: any) {
      const payload = error?.response?.data;
      const retry = Number(payload?.data?.retryAfterSeconds);
      if (retry > 0) setCooldown(retry);
      if (typeof payload?.data?.resendsRemaining === "number") {
        setResendsRemaining(payload.data.resendsRemaining);
      }
      const locked =
        error?.response?.status === 429 ||
        payload?.data?.locked === true ||
        payload?.data?.reason === "code_send_abuse";
      setDataModal({
        isOpen: true,
        type: "error",
        title: locked
          ? "Reenvío temporalmente bloqueado"
          : "No se pudo reenviar",
        message:
          payload?.message || "No fue posible reenviar el código ahora.",
        onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
        onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
      });
    } finally {
      resendingRef.current = false;
      setLoadingResend(false);
    }
  };

  return (
    <section
      className={`border ${styles.section}`}
      data-testid="register-verify-email"
    >
      <div className={styles.containerImg}>
        <ImgWithFallback
          className={styles.img}
          src="/pc_gamer.jpeg"
          alt=""
          loading="lazy"
        />
      </div>

      <div className={styles.containerForm}>
        <div className={styles.theHead}>
          <span>Verifica tu correo electrónico</span>
          <br />
          <p>
            Enviamos un código de 6 dígitos a{" "}
            <span>{maskedEmail || "tu correo"}</span>. Ingrésalo para crear tu
            cuenta.
          </p>
        </div>

        <form className="w-[80%]" onSubmit={handleConfirm}>
          <div className="input-group mb-3">
            <input
              id="register-verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="Código de 6 dígitos"
              className={`w-[100%] border p-1 ${invalidFieldClass(Boolean(fieldErrors.code))}`}
              value={code}
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(next);
                setFieldErrors((prev) => (prev.code ? {} : prev));
              }}
              aria-invalid={Boolean(fieldErrors.code) || undefined}
              aria-describedby={
                fieldErrors.code ? "register-verify-code-error" : undefined
              }
              data-cy="register-verify-code"
            />
            <FieldError
              id="register-verify-code-error"
              message={fieldErrors.code}
            />
          </div>

          <div
            className={`${styles.btnRegisterActions} flex flex-col items-center justify-center mt-3`}
          >
            <button
              type="submit"
              disabled={loadingConfirm}
              data-cy="register-verify-submit"
            >
              {loadingConfirm ? (
                <MdAutorenew size={20} className="m-auto the-spinner" />
              ) : (
                "Verificar y crear cuenta"
              )}
            </button>

            <button
              type="button"
              className="border"
              disabled={loadingResend || cooldown > 0 || resendsRemaining === 0}
              onClick={handleResend}
              data-cy="register-verify-resend"
            >
              {loadingResend ? (
                <MdAutorenew size={20} className="m-auto the-spinner" />
              ) : cooldown > 0 ? (
                `Reenviar en ${cooldown}s`
              ) : (
                "Reenviar código"
              )}
            </button>

            {resendsRemaining != null ? (
              <p
                style={{
                  marginTop: 10,
                  fontSize: 13,
                  color: "#6b7280",
                  textAlign: "center",
                }}
              >
                Reenvíos restantes: {resendsRemaining}
              </p>
            ) : null}

            <button
              type="button"
              className={styles.btnBackHome}
              onClick={() => router.push("/")}
              data-cy="register-verify-back-home"
            >
              <span className={styles.btnBackHomeIcon} aria-hidden>
                <ArrowLeft size={16} strokeWidth={2.25} />
              </span>
              Volver a inicio
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
