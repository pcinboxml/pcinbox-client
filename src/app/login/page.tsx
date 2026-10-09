"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * No hay pantalla de login dedicada: el acceso es desde el navbar en /principal.
 * Esta ruta existe para redirects legacy (/login).
 */
export default function LoginRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/principal");
  }, [router]);

  return (
    <main className="min-h-[40vh] flex items-center justify-center text-gray-600 dark:text-zinc-300 text-sm">
      Redirigiendo al inicio de sesión…
    </main>
  );
}
