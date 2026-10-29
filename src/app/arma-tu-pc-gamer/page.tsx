import type { Metadata } from "next";
import Link from "next/link";
import LandingImage from "./LandingImage";
import "./arma-tu-pc-gamer.css";

export const metadata: Metadata = {
  title: "Arma tu PC Gamer | PCInbox",
  description:
    "Elige tu PC Gamer de entrada, intermedia o profesional y ármala a tu gusto.",
};

const TIERS = [
  {
    href: "/arma-tu-pc-gamer/entrada",
    src: "/PC_Gamer_de_Entrada.png",
    alt: "PC Gamer de entrada",
  },
  {
    href: "/arma-tu-pc-gamer/intermedia",
    src: "/PC_Gamer_Intermedia.png",
    alt: "PC Gamer intermedia",
  },
  {
    href: "/arma-tu-pc-gamer/profesional",
    src: "/PC_Gamer_Profesional.png",
    alt: "PC Gamer profesional",
  },
];

export default function ArmaTuPcGamerPage() {
  return (
    <section className="arma-tu-pc-page">
      <LandingImage
        src="/arma-tu-pc-gamer.gif"
        alt="Arma tu PC Gamer"
        aspect="2560 / 320"
        className="arma-tu-pc-page-banner"
      />
      <div className="arma-tu-pc-tiers">
        {TIERS.map((tier) => (
          <Link className="arma-tu-pc-tier" href={tier.href} key={tier.href}>
            <LandingImage src={tier.src} alt={tier.alt} aspect="1060 / 1484" />
          </Link>
        ))}
      </div>
    </section>
  );
}
