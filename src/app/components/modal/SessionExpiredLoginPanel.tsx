"use client";

import { Alert } from "@mui/material";
import { ChangeEvent, FormEvent } from "react";
import { FcGoogle } from "react-icons/fc";
import { MdClose } from "react-icons/md";
import useLogin from "@/app/services/useLogin";
import { buildAbsoluteReturnUrl } from "@/app/utils/sessionExpiredModal";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";
import {
  FieldError,
  invalidFieldClass,
} from "@/app/utils/formFieldValidation";

type Props = {
  returnUrl: string;
  onClose?: () => void;
};

const SessionExpiredLoginPanel = ({ returnUrl, onClose }: Props) => {
  const {
    formData,
    loadingLogin,
    loadingLoginGoogle,
    showAlert,
    messageError,
    onSubmit,
    setFormData,
    closeAlert,
    onLoginGoogle,
    fieldErrors,
  } = useLogin({ returnUrl });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    onSubmit(event);
  };

  return (
    <form
      className="session-login-panel formLogin"
      onSubmit={handleSubmit}
    >
      <div className="session-login-panel__body">
        <div className="form-group">
          <label htmlFor="session-expired-email">Email</label>
          <input
            id="session-expired-email"
            type="email"
            placeholder="Email"
            className={invalidFieldClass(Boolean(fieldErrors.email))}
            value={formData.email}
            disabled={loadingLogin || loadingLoginGoogle}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              setFormData((prev) => ({ ...prev, email: event.target.value }))
            }
            aria-invalid={Boolean(fieldErrors.email) || undefined}
            aria-describedby={
              fieldErrors.email ? "session-expired-email-error" : undefined
            }
          />
          <FieldError
            id="session-expired-email-error"
            message={fieldErrors.email}
          />
        </div>

        <div className="form-group">
          <label htmlFor="session-expired-password">Contraseña</label>
          <input
            id="session-expired-password"
            type="password"
            placeholder="Contraseña"
            className={invalidFieldClass(Boolean(fieldErrors.password))}
            value={formData.password}
            disabled={loadingLogin || loadingLoginGoogle}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              setFormData((prev) => ({ ...prev, password: event.target.value }))
            }
            aria-invalid={Boolean(fieldErrors.password) || undefined}
            aria-describedby={
              fieldErrors.password
                ? "session-expired-password-error"
                : undefined
            }
          />
          <FieldError
            id="session-expired-password-error"
            message={fieldErrors.password}
          />
        </div>

        {showAlert ? (
          <Alert
            color="error"
            icon
            className="mb-1 mt-1"
            action={
              <button type="button" onClick={closeAlert}>
                <MdClose />
              </button>
            }
          >
            <span>{messageError}</span>
          </Alert>
        ) : null}

        <div className="formLogin-divider" />

        <div className="group-btn">
          <button
            type="submit"
            className="btn-login-primary"
            disabled={loadingLogin || loadingLoginGoogle}
          >
            <LoadingButtonContent loading={loadingLogin} spinnerSize={20}>
              Iniciar sesión
            </LoadingButtonContent>
          </button>
          {onClose ? (
            <button
              type="button"
              className="btn-login-secondary"
              disabled={loadingLogin || loadingLoginGoogle}
              onClick={onClose}
            >
              Cerrar
            </button>
          ) : null}
        </div>

        <div className="formLogin-or">
          <span className="formLogin-or-line" />
          <span className="formLogin-or-text">o</span>
          <span className="formLogin-or-line" />
        </div>

        <button
          type="button"
          className="btn-login-google"
          disabled={loadingLogin || loadingLoginGoogle}
          onClick={() => onLoginGoogle(buildAbsoluteReturnUrl(returnUrl))}
        >
          <LoadingButtonContent loading={loadingLoginGoogle} spinnerSize={20}>
            <span className="inline-flex items-center justify-center gap-2">
              <FcGoogle size={22} />
              Iniciar sesión con Google
            </span>
          </LoadingButtonContent>
        </button>
      </div>
    </form>
  );
};

export default SessionExpiredLoginPanel;
