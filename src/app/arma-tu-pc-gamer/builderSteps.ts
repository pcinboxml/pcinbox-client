import ProductI from "@/app/interfaces/products/product.interface";
import { foldedIncludes, looseIncludes } from "@/app/utils/looseMatch";

export type BuilderStep = {
  id: string;
  label: string;
  patterns: string[];
  categoryExcludes?: string[];
  nameIncludes?: string[];
  nameExcludes?: string[];
  required: boolean;
};

export const BUILDER_STEPS: BuilderStep[] = [
  {
    id: "procesador",
    label: "Procesador",
    patterns: ["procesadores", "procesador"],
    required: true,
  },
  {
    id: "madre",
    label: "Tarjeta Madre",
    patterns: ["tarjetas madre", "tarjeta madre", "motherboard", "motherboards"],
    required: true,
  },
  {
    id: "ram",
    label: "Memoria Ram",
    patterns: ["memorias ram", "memoria ram", "memorias", "memoria"],
    categoryExcludes: ["lector"],
    nameExcludes: ["usb", "flash", "pendrive", "lector", "lectores", "micro sd", "microsd", "sodimm", "so-dimm", "so dimm"],
    required: true,
  },
  {
    id: "ssd",
    label: "SSD",
    patterns: ["almacenamiento"],
    nameIncludes: ["ssd", "nvme", "m.2", "m2"],
    required: true,
  },
  {
    id: "extra",
    label: "SSD o HDD Extra",
    patterns: ["almacenamiento"],
    nameIncludes: ["ssd", "hdd", "nvme", "disco"],
    required: false,
  },
  {
    id: "gpu",
    label: "Tarjeta de Video",
    patterns: ["tarjetas de video", "tarjeta de video", "tarjeta grafica"],
    required: true,
  },
  {
    id: "cooling",
    label: "Enfriamiento",
    patterns: ["enfriamiento"],
    nameIncludes: ["cpu", "disipador", "aio", "liquido", "liquid", "torre", "water"],
    nameExcludes: ["gabinete"],
    required: true,
  },
  {
    id: "gabinete",
    label: "Gabinete",
    patterns: ["gabinetes", "gabinete"],
    required: true,
  },
  {
    id: "fuente",
    label: "Fuente de Poder",
    patterns: ["fuentes de poder", "fuente de poder"],
    required: true,
  },
  {
    id: "fans",
    label: "Ventiladores",
    patterns: ["enfriamiento", "ventiladores", "ventilador"],
    nameIncludes: ["ventilador", "ventiladores", "fan"],
    nameExcludes: ["p/cpu", "para cpu", "disipador", "aio", "liquido", "liquid"],
    required: false,
  },
  {
    id: "licencia",
    label: "Licencia",
    patterns: ["software"],
    nameIncludes: ["windows", "office", "licencia", "antivirus"],
    required: false,
  },
];

export type CatalogCategory = {
  idCategorie: number;
  name: string;
};

export function categoryNameOf(
  product: ProductI,
  categories: CatalogCategory[],
): string {
  const direct =
    (product as ProductI & { nameCategoria?: string; categoryName?: string })
      .nameCategoria ||
    (product as ProductI & { categoryName?: string }).categoryName ||
    "";
  if (direct) return String(direct);

  const categoryId = Number(product.categoryId);
  const found = categories.find(
    (category) => Number(category.idCategorie) === categoryId,
  );
  return found?.name ?? "";
}

export function productMatchesStep(
  product: ProductI,
  step: BuilderStep,
  categories: CatalogCategory[],
): boolean {
  const category = categoryNameOf(product, categories);
  const name = `${product.name ?? ""} ${product.sku ?? ""}`;
  const detail = `${product.name ?? ""} ${product.sku ?? ""} ${product.description ?? ""}`;

  // PCinbox a veces no manda categoryId. El nombre dice qué componente es.
  // No se usa la ficha completa: un PC armado trae todas las piezas en las características.
  if (
    category &&
    step.categoryExcludes?.some(
      (pattern) => looseIncludes(category, pattern) || foldedIncludes(category, pattern),
    )
  ) {
    return false;
  }

  const categoryOk = category
    ? step.patterns.some(
        (pattern) => looseIncludes(category, pattern) || foldedIncludes(category, pattern),
      )
    : step.patterns.some(
        (pattern) => looseIncludes(name, pattern) || foldedIncludes(name, pattern),
      );
  if (!categoryOk) return false;

  if (step.nameIncludes?.length) {
    const included = step.nameIncludes.some((pattern) => looseIncludes(detail, pattern));
    if (!included) return false;
  }

  if (step.nameExcludes?.some((pattern) => looseIncludes(detail, pattern))) {
    return false;
  }

  return true;
}
