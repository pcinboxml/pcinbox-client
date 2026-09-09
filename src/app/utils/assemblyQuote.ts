import ProductI from "../interfaces/products/product.interface";
import { getSessionEmailFromToken } from "./deliveryQuoteBreakdown";

/**
 * Si la sesión es la cuenta assembly autorizada y el carrito parece PC completa,
 * devuelve la contraseña de env esperada; si no, null.
 */
export function needsAssemblyPassword(
  products: ProductI[] | ProductI | null | undefined,
): string | null {
  if (!products) return null;

  const currentEmail = getSessionEmailFromToken();
  const authorizedEmail = process.env.NEXT_PUBLIC_ASSEMBLY_AUTHORIZED_EMAIL;
  const assemblyPassword = process.env.NEXT_PUBLIC_ASSEMBLY_PASSWORD;
  if (!currentEmail || currentEmail !== authorizedEmail || !assemblyPassword) {
    return null;
  }

  const productsArr = Array.isArray(products) ? products : [products];
  if (!productsArr.length) return null;

  const hasComponent = (keywords: string[]) =>
    productsArr.some((p) => {
      const textToSearch =
        `${p.name || ""} ${p.description || ""} ${JSON.stringify(p.caracteristicas || "")}`.toLowerCase();
      return keywords.some((k) => textToSearch.includes(k));
    });

  const completeBuild =
    hasComponent(["procesador", "cpu", "ryzen", "core i", "intel core"]) &&
    hasComponent(["madre", "motherboard", "placa base", "tarjeta madre"]) &&
    hasComponent(["ram", "memoria"]) &&
    hasComponent(["ssd", "disco", "hdd", "estado solido", "nvme"]) &&
    hasComponent(["gabinete", "case", "chasis", "torre"]) &&
    hasComponent(["fuente", "psu", "power supply"]);

  if (!completeBuild) return null;
  return assemblyPassword;
}
