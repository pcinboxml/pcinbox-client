import type { Metadata } from "next";
import GamerQuiz from "./GamerQuiz";
import "./arma-tu-pc-gamer.css";

export const metadata: Metadata = {
  title: "Arma tu PC Gamer | PCInbox",
  description:
    "Elige tu PC Gamer de entrada, intermedia o profesional y ármala a tu gusto.",
};

export default function ArmaTuPcGamerPage() {
  return (
    <section className="arma-tu-pc-page">
      <GamerQuiz />
    </section>
  );
}
