import type { Metadata } from "next";
import NotFoundView from "./components/notFound/NotFoundView";

export const metadata: Metadata = {
  title: "Página no encontrada | PCINBOX",
  description: "La página que buscas no existe o fue movida.",
};

export default function NotFound() {
  return <NotFoundView />;
}
