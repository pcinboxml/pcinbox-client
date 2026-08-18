"use client";

import { Alert } from "@mui/material";
import { ChangeEvent, FormEvent } from "react";
import { FcGoogle } from "react-icons/fc";
import { MdClose } from "react-icons/md";
import useLogin from "@/app/services/useLogin";
import { buildAbsoluteReturnUrl } from "@/app/utils/sessionExpiredModal";
import LoadingButtonContent from "../loadingButtonContent/LoadingButtonContent";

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
  } = useLogin({ returnUrl });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    onSubmit(event);
  };

  return (
    <form
      className="app-modal-split formLogin mx-auto w-full max-w-[360px]"
      onSubmit={handleSubmit}
    >
      <div className="app-modal-scroll px-1 py-2">
        <div className="form-group">
          <label htmlFor="session-expired-email">Email</label>
          <input
            id="session-expired-email"
            type="email"
            placeholder="Email"
            className="border w-full"
            value={formData.email}
            disabled={loadingLogin || loadingLoginGoogle}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              setFormData((prev) => ({ ...prev, email: event.target.value }))
            }
          />
        </div>

        <div className="form-group mt-2">
          <label htmlFor="session-expired-password">Contraseña</label>
          <input
            id="session-expired-password"
            type="password"
            placeholder="Contraseña"
            className="border w-full"
            value={formData.password}
            disabled={loadingLogin || loadingLoginGoogle}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              setFormData((prev) => ({ ...prev, password: event.target.value }))
            }
          />
        </div>

        {showAlert ? (
          <Alert
            color="error"
            icon
            className="mb-1 mt-2"
            action={
              <button type="button" onClick={closeAlert}>
                <MdClose />
              </button>
            }
          >
            <span>{messageError}</span>
          </Alert>
        ) : null}
      </div>

      <div className="app-modal-actions flex flex-col gap-3">
        <div className="flex gap-2">
          <button
            type="submit"
            className="cursor-pointer flex-1 bg-[#bb3d4b] text-white rounded px-3 py-2 font-semibold disabled:opacity-60"
            disabled={loadingLogin || loadingLoginGoogle}
          >
            <LoadingButtonContent loading={loadingLogin} spinnerSize={20}>
              Iniciar sesión
            </LoadingButtonContent>
          </button>
          {onClose ? (
            <button
              type="button"
              className="cursor-pointer border rounded px-3 py-2 text-[#808080]"
              disabled={loadingLogin || loadingLoginGoogle}
              onClick={onClose}
            >
              Cerrar
            </button>
          ) : null}
        </div>

        <div className="flex w-full items-center justify-center gap-2">
          <div className="h-1 w-[40%] border border-[#ccc] bg-[#ccc]" />
          <span className="text-sm text-gray-500">o</span>
          <div className="h-1 w-[40%] border border-[#ccc] bg-[#ccc]" />
        </div>

        <button
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded border p-2 disabled:opacity-60"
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
