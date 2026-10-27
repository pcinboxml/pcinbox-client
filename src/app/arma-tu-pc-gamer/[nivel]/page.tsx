import { notFound } from "next/navigation";
import PcBuilder from "./PcBuilder";
import styles from "./pc-build.module.css";

const TIERS = {
  entrada: {
    title: "PC Gamer de entrada",
    image: "/PC_Gamer_de_Entrada.png",
  },
  intermedia: {
    title: "PC Gamer intermedia",
    image: "/PC_Gamer_Intermedia.png",
  },
  profesional: {
    title: "PC Gamer profesional",
    image: "/PC_Gamer_Profesional.png",
  },
} as const;

type Nivel = keyof typeof TIERS;

type Props = {
  params: Promise<{ nivel: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { nivel } = await params;
  const tier = TIERS[nivel as Nivel];
  return {
    title: tier
      ? `${tier.title} | Arma tu PC Gamer`
      : "Arma tu PC Gamer | PCInbox",
  };
}

export default async function ArmaTuPcNivelPage({ params }: Props) {
  const { nivel } = await params;
  const tier = TIERS[nivel as Nivel];
  if (!tier) notFound();

  return (
    <PcBuilder
      className={styles.root}
      nivel={nivel}
      title={tier.title}
      image={tier.image}
    />
  );
}
