"use client";

import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { useEffect, useRef, useState } from "react";
import { MdAutorenew } from "react-icons/md";
import {
  FieldError,
  focusFirstInvalidField,
  invalidFieldClass,
  isBlankValue,
} from "@/app/utils/formFieldValidation";

const RemoveAccountComponent = () => {
  const [pass, setPass] = useState<string>("");
  const [passwordError, setPasswordError] = useState("");
  const [loadingRemoveAccount, setLoadingRemoveAccount] =
    useState<boolean>(false);
  const [authGoogle, setAuthGoogle] = useState<boolean | null>(null);
  const submittingRef = useRef(false);

  const { requestPost } = useService();
  const { setDataModal } = useTheContext();

  useEffect(() => {
    if (
      localStorage.getItem("authGoogle") &&
      localStorage.getItem("authGoogle") == "true"
    ) {
      setAuthGoogle(true);
    } else if (
      localStorage.getItem("authGoogle") &&
      localStorage.getItem("authGoogle") == "false"
    ) {
      setAuthGoogle(false);
    }
  }, []);

  const handleOnRemoveAccount = async () => {
    if (submittingRef.current || loadingRemoveAccount) return;
    if (authGoogle == false && isBlankValue(pass)) {
      setPasswordError("Ingresa tu contraseña para confirmar.");
      focusFirstInvalidField(["remove-account-password"]);
      return;
    }
    setPasswordError("");
    try {
      submittingRef.current = true;
      setLoadingRemoveAccount(true);
      const resp = await requestPost(
        {
          pass: pass,
        },
        "/user/removeAccount",
        { suppressErrorModal: true },
      );
      if (resp.status == 200) {
        setLoadingRemoveAccount(false);

        setDataModal({
          isOpen: true,
          title: "Correcto",
          message: "Cuenta eliminada correctamente",
          type: "success",
          showActions: true,
          onClose: () => {
            localStorage.removeItem("email");
            localStorage.removeItem("token");
            localStorage.removeItem("name");
            localStorage.removeItem("lastname");
            localStorage.removeItem("authGoogle");
            localStorage.removeItem("idUser");
            window.location.href = "/principal";
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
          onConfirm: () => {
            localStorage.removeItem("email");
            localStorage.removeItem("token");
            localStorage.removeItem("name");
            localStorage.removeItem("lastname");
            localStorage.removeItem("authGoogle");
            localStorage.removeItem("idUser");
            window.location.href = "/principal";
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          },
        });
      }
    } catch (error) {
      submittingRef.current = false;
      setLoadingRemoveAccount(false);
    }
  };

  return (
    <form
      className="app-modal-split"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <div className="app-modal-scroll px-5 py-4">
        <span className="block text-center text-gray-700 dark:text-zinc-200">
          ¿Estas seguro de {authGoogle ? "desvincular" : "eliminar"} tu cuenta?
          esto no se puede deshacer
        </span>
        {authGoogle == false ? (
          <>
            <input
              id="remove-account-password"
              type="password"
              value={pass}
              onChange={(event) => {
                setPass(event.target.value);
                setPasswordError("");
              }}
              className={`w-full border p-2 mt-3 rounded ${invalidFieldClass(Boolean(passwordError))}`}
              placeholder="Confirma tu contraseña:"
              aria-invalid={Boolean(passwordError) || undefined}
              aria-describedby={
                passwordError ? "remove-account-password-error" : undefined
              }
              onKeyDown={async (event) => {
                if (event.key === "Enter") {
                  if (submittingRef.current || loadingRemoveAccount) return;
                  await handleOnRemoveAccount();
                }
              }}
            />
            <FieldError
              id="remove-account-password-error"
              message={passwordError}
            />
          </>
        ) : null}
      </div>

      <div className="app-modal-actions grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          }}
          className="min-h-[42px] px-4 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-muted)] font-medium cursor-pointer hover:bg-[var(--app-surface-muted)]"
        >
          Cancelar
        </button>
        <button
          disabled={loadingRemoveAccount}
          type="button"
          onClick={async () => {
            await handleOnRemoveAccount();
          }}
          className="min-h-[42px] px-4 py-2 rounded-lg border border-[var(--app-destructive-border,#fca5a5)] bg-[var(--app-destructive-solid,#b91c1c)] text-[var(--app-destructive-on-solid,#fff)] font-bold cursor-pointer hover:bg-[var(--app-destructive-solid-hover,#991b1b)] disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loadingRemoveAccount ? (
            <MdAutorenew size={20} className="m-auto the-spinner" />
          ) : (
            <>Eliminar cuenta</>
          )}
        </button>
      </div>
    </form>
  );
};

export default RemoveAccountComponent;
