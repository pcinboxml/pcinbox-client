"use client";

import { Alert, Button } from "@mui/material";
import { usePathname } from "next/navigation";
import { useTheContext } from "@/app/services/globalContext";
import { openAuthRequiredModal, closeAuthModal } from "@/app/utils/sessionExpiredModal";
import { hasValidAuthSession } from "@/app/utils/authStorage";

type AccountAuthRequiredProps = {
  title?: string;
  message?: string;
  className?: string;
};

const AccountAuthRequired = ({
  title = "Inicia sesión para continuar",
  message = "Esta sección requiere una cuenta activa. Inicia sesión para acceder al contenido.",
  className,
}: AccountAuthRequiredProps) => {
  const pathname = usePathname();
  const { setDataModal } = useTheContext();

  return (
    <div
      className={`flex flex-col items-center justify-center min-h-[280px] p-6 ${className ?? ""}`}
    >
      <Alert
        severity="info"
        sx={{ maxWidth: 560, width: "100%" }}
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => {
              if (hasValidAuthSession()) {
                closeAuthModal(setDataModal);
                return;
              }
              openAuthRequiredModal(setDataModal, pathname);
            }}
          >
            Iniciar sesión
          </Button>
        }
      >
        <strong>{title}</strong>
        <br />
        {message}
      </Alert>
    </div>
  );
};

export default AccountAuthRequired;
