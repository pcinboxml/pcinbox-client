import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mantenimiento | Diagnóstico | Actualización - PCINBOX",
  description: "Agenda el mantenimiento de tus equipos con nosotros.",
  openGraph: {
    title: "Mantenimiento de Equipos - PCINBOX",
    description: "Agenda el mantenimiento de tus equipos con nosotros.",
    url: `https://${process.env.NEXT_PUBLIC_NODE_ENV === "local" ? "localhost:3001" : process.env.NEXT_PUBLIC_NODE_ENV === "qa" ? "client-qa.pcinbox.com.mx" : "www.pcinbox.com.mx"}/reservas/mantenimiento`,
    images: [
      {
        url: process.env.NEXT_PUBLIC_NODE_ENV === "local" ? "https://d0f8-177-245-245-25.ngrok-free.app/og-reservas-v5.jpg" :
          process.env.NEXT_PUBLIC_NODE_ENV === "qa" ?
            "https://client-qa.pcinbox.com.mx/og-reservas-v5.jpg" :
            "https://www.pcinbox.com.mx/og-reservas-v5.jpg",
        width: 800,
        height: 800,
        alt: "Mantenimiento PCINBOX",
      },
    ],
    locale: "es_MX",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mantenimiento de Equipos - PCINBOX",
    description: "Agenda el mantenimiento de tus equipos con nosotros.",
    images: ["/og-reservas-v5.jpg"],
  },
};

export default function MantenimientoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
