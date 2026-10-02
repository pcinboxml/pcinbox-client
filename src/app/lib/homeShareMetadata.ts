import type { Metadata } from "next";
import { getSiteUrl } from "@/app/lib/getSiteUrl";

export const HOME_OG_TITLE = "PCInbox | Tecnología y componentes";
export const HOME_OG_DESCRIPTION =
  "Tu mejor jugada: rendimiento, estilo y victoria. Componentes, PCs gamer y tecnología en PCInbox.";

/** Tamaño recomendado por WhatsApp / Facebook para preview grande. */
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

export function getHomeOgImageUrl(): string {
  return `${getSiteUrl()}/og-home.jpg`;
}

export function buildHomeShareMetadata(path: "/" | "/principal" = "/"): Metadata {
  const url = path === "/" ? getSiteUrl() : `${getSiteUrl()}/principal`;
  const image = getHomeOgImageUrl();

  return {
    title: {
      absolute: HOME_OG_TITLE,
    },
    description: HOME_OG_DESCRIPTION,
    metadataBase: new URL(getSiteUrl()),
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: HOME_OG_TITLE,
      description: HOME_OG_DESCRIPTION,
      url,
      siteName: "PCInbox",
      locale: "es_MX",
      type: "website",
      images: [
        {
          url: image,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          alt: "PCInbox — Tu mejor jugada",
          type: "image/jpeg",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: HOME_OG_TITLE,
      description: HOME_OG_DESCRIPTION,
      images: [image],
    },
  };
}
