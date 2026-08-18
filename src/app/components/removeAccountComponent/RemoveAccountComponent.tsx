"use client";

import { useTheContext } from "@/app/services/globalContext";
import useService from "@/app/services/useService";
import { useEffect, useRef, useState } from "react";
import { MdAutorenew } from "react-icons/md";

const RemoveAccountComponent = () => {
  const [pass, setPass] = useState<string>("");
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
    if (authGoogle == false && (pass.trim() == "" || pass.trim().length == 0)) {
      return;
    }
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
      className="flex flex-col flex-1 min-h-0 w-full overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
        <span className="block text-center text-gray-700">
          ¿Estas seguro de {authGoogle ? "desvincular" : "eliminar"} tu cuenta?
          esto no se puede deshacer
        </span>
        {authGoogle == false ? (
          <input
            type="password"
            value={pass}
            onChange={(event) => setPass(event.target.value)}
            className="w-full border p-2 mt-3 rounded"
            placeholder="Confirma tu contraseña:"
            onKeyDown={async (event) => {
              if (event.key === "Enter") {
                if (submittingRef.current || loadingRemoveAccount) return;
                await handleOnRemoveAccount();
              }
            }}
          />
        ) : null}
      </div>

      <div className="shrink-0 grid grid-cols-2 gap-3 px-5 pt-4 pb-5 border-t border-gray-200 bg-white">
        <button
          type="button"
          onClick={() => {
            setDataModal((prev) => ({ ...prev, isOpen: false }));
          }}
          className="min-h-[42px] px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-600 font-medium cursor-pointer hover:bg-gray-50"
        >
          Cancelar
        </button>
        <button
          disabled={loadingRemoveAccount}
          type="button"
          onClick={async () => {
            await handleOnRemoveAccount();
          }}
          className="min-h-[42px] px-4 py-2 rounded-lg border-0 bg-[#bb3d4b] text-white font-bold cursor-pointer hover:bg-[#a32d39] disabled:opacity-60 disabled:cursor-not-allowed"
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
