import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mantenimiento | Reservas - PCINBOX",
  description: "Agenda el mantenimiento de tus equipos con nosotros. Servicio profesional, rápido y seguro.",
  openGraph: {
    title: "Mantenimiento de Equipos - PCINBOX",
    description: "Agenda el mantenimiento de tus equipos con nosotros. Servicio profesional, rápido y seguro.",
    url: "https://pcinbox.com/reservas/mantenimiento",
    images: [
      {
        url: "/open-graph-image-reservas.jpg",
        width: 1200,
        height: 630,
        alt: "Mantenimiento PCINBOX",
      },
    ],
    locale: "es_MX",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mantenimiento de Equipos - PCINBOX",
    description: "Agenda el mantenimiento de tus equipos con nosotros. Servicio profesional, rápido y seguro.",
    images: ["/open-graph-image-reservas.jpg"],
  },
};

export default function MantenimientoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
