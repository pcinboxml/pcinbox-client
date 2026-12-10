export type SpecItem = {
  prop?: string;
  value?: string;
  group?: string;
  grupo?: string;
  section?: string;
  seccion?: string;
};

export type SpecGroup = { title: string; items: SpecItem[] };

export const OTHER_GROUP = "Otras características";
export const SINGLE_GROUP = "Especificaciones";

/**
 * Reglas en orden de prioridad: la primera que coincide con el NOMBRE de la
 * propiedad (sin acentos, minúsculas) define la tarjeta. Las más específicas
 * van primero para que "Conector de energía" caiga en Puertos y no en Energía.
 */
const GROUP_RULES: { title: string; test: RegExp }[] = [
  {
    title: "Peso y dimensiones",
    test: /\b(peso|ancho|alto|altura|profundidad|largo|longitud|dimension(es)?|grosor|espesor)\b/,
  },
  {
    title: "Puertos e interfaces",
    test: /(puerto|conector|interfaz|interface|usb|hdmi|displayport|\bvga\b|\bdvi\b|ranura|slot|cableado|sata|pci|ethernet|rj-?45|\bjack\b|bahia|alimentador|thunderbolt)/,
  },
  {
    title: "Control de energía",
    test: /(potencia|corriente|voltaje|tension|consumo|energia|\btdp\b|watt|amper|bateria|autonomia|frecuencia de entrada|eficiencia)/,
  },
  {
    title: "Conectividad",
    test: /(wi-?fi|bluetooth|inalambric|\bred\b|\blan\b|conectividad|\bnfc\b|\b5g\b|\blte\b|\bgps\b)/,
  },
  {
    title: "Procesador",
    test: /(procesador|nucleo|hilos|threads|socket|\bcpu\b|cache|generacion|chipset)/,
  },
  { title: "Memoria", test: /(memoria|\bram\b|ddr\d?)/ },
  {
    title: "Almacenamiento",
    test: /(almacenamiento|disco|\bssd\b|\bhdd\b|nvme|capacidad)/,
  },
  {
    title: "Pantalla",
    test: /(pantalla|display|panel|resolucion|brillo|refresco|pulgadas|tactil|contraste)/,
  },
  {
    title: "Gráficos",
    test: /(grafic|\bgpu\b|vram|video|tarjeta de video)/,
  },
  {
    title: "Audio",
    test: /(audio|sonido|altavoz|bocina|microfono|auricular|impedancia|sensibilidad|respuesta de frecuencia)/,
  },
  {
    title: "Sistema y software",
    test: /(sistema operativo|software|licencia|firmware|\bversion\b|idioma|aplicacion)/,
  },
  {
    title: "Diseño",
    test: /(color|diseno|enfriamiento|ventilador|iluminacion|\brgb\b|material|acabado|ubicacion|forma del|estilo)/,
  },
  {
    title: "Desempeño",
    test: /(desempeno|rendimiento|certificacion|utilizar|compatib|velocidad|factor|tecnologia|nivel de ruido|\bruido\b)/,
  },
  { title: "Garantía", test: /(garantia)/ },
  {
    title: "Información general",
    test: /(marca|modelo|\bserie\b|\bsku\b|\bupc\b|numero de parte|fabricante|origen|contenido|incluye|tipo\b)/,
  },
];

/** Orden de aparición de las tarjetas (las no listadas van después; "Otras" al final). */
const GROUP_ORDER = [
  "Diseño",
  "Desempeño",
  "Peso y dimensiones",
  "Control de energía",
  "Puertos e interfaces",
  "Procesador",
  "Memoria",
  "Almacenamiento",
  "Pantalla",
  "Gráficos",
  "Audio",
  "Conectividad",
  "Sistema y software",
  "Información general",
  "Garantía",
];

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

function explicitGroup(item: SpecItem): string {
  return String(
    item.group ?? item.grupo ?? item.section ?? item.seccion ?? "",
  ).trim();
}

/** Pistas por unidad del valor cuando el nombre de la propiedad es ambiguo. */
function groupFromValue(value: string): string | null {
  const v = normalize(value);
  if (/^\d+([.,]\d+)?\s*(w|kw|v|a|ma|mah|wh)\b/.test(v)) return "Control de energía";
  if (/^\d+([.,]\d+)?\s*(mm|cm|kg|g|lb|in)\b/.test(v)) return "Peso y dimensiones";
  return null;
}

function classify(item: SpecItem): string {
  const explicit = explicitGroup(item);
  if (explicit) return explicit;
  const key = normalize(String(item.prop ?? ""));
  const rule = GROUP_RULES.find((r) => r.test.test(key));
  if (rule) return rule.title;
  return groupFromValue(String(item.value ?? "")) ?? OTHER_GROUP;
}

function rank(title: string): number {
  if (title === OTHER_GROUP) return 10_000;
  const i = GROUP_ORDER.indexOf(title);
  return i === -1 ? 5_000 : i;
}

/**
 * Agrupa automáticamente las especificaciones:
 * 1. Usa `group`/`section` si el dato lo trae; si no, clasifica por palabras clave.
 * 2. Las tarjetas con una sola propiedad (clasificadas por heurística) se
 *    funden en "Otras características" para evitar tarjetas sueltas.
 * 3. Si no queda variedad (todo en una sola tarjeta), se muestra una única
 *    tarjeta "Especificaciones".
 */
export function buildSpecGroups(items: SpecItem[]): SpecGroup[] {
  const map = new Map<string, SpecItem[]>();
  const explicit = new Set<string>();
  items.forEach((item) => {
    const title = classify(item);
    if (explicitGroup(item)) explicit.add(title);
    if (!map.has(title)) map.set(title, []);
    map.get(title)!.push(item);
  });

  for (const [title, list] of Array.from(map)) {
    if (title !== OTHER_GROUP && !explicit.has(title) && list.length === 1) {
      map.delete(title);
      map.set(OTHER_GROUP, [...(map.get(OTHER_GROUP) ?? []), ...list]);
    }
  }

  const groups = Array.from(map, ([title, list]) => ({ title, items: list }));
  if (groups.length === 1) {
    return [{ title: SINGLE_GROUP, items: groups[0].items }];
  }
  return groups.sort((a, b) => rank(a.title) - rank(b.title));
}
