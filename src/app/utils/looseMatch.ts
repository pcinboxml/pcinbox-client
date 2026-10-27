/** Minúsculas, sin acentos, letras sueltas juntas y el número pegado al código. */
export function hardenText(value: unknown): string {
  let text = String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&#(\d+);/g, (_, code) => {
      const number = Number(code);
      return Number.isFinite(number) ? String.fromCharCode(number) : " ";
    })
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  let previous = "";
  while (previous !== text) {
    previous = text;
    text = text.replace(/\b([a-z])\s+(?=[a-z]\b)/g, "$1");
  }

  return text
    .replace(/([a-z])\s+(?=\d)/g, "$1")
    .replace(/(\d)\s+(?=[a-z])/g, "$1");
}

function compact(value: string): string {
  return value.replace(/[^a-z0-9]/g, "");
}

const BRAND_TAILS = [
  "master",
  "gaming",
  "super",
  "byte",
  "plus",
  "core",
  "wifi",
  "link",
  "rog",
  "pro",
  "xt",
  "ti",
  "x",
  "s",
  "e",
];

function piecesOf(text: string): string[] {
  const tokens = text.split(" ").filter(Boolean);
  const pieces = [...tokens];
  for (let index = 0; index < tokens.length - 1; index += 1) {
    pieces.push(tokens[index] + tokens[index + 1]);
    if (index < tokens.length - 2) {
      pieces.push(tokens[index] + tokens[index + 1] + tokens[index + 2]);
    }
  }
  return pieces;
}

/** Cola vacía, un sufijo comercial o ese sufijo más el modelo: x700 entra, corei no. */
function brandSuffixOk(suffix: string): boolean {
  if (!suffix) return true;
  if (/^\d/.test(suffix)) return true;
  return BRAND_TAILS.some((tail) => {
    if (suffix === tail) return true;
    return suffix.startsWith(tail) && /^\d/.test(suffix.slice(tail.length));
  });
}

/**
 * La marca coincide aunque esté pegada, separada o con el modelo junto.
 * INTEL, INTELX e INTELx700 entran. "inteligente" y ASUSTOR no.
 */
export function textHasLooseBrand(brandName: string, text: unknown): boolean {
  const brand = compact(hardenText(brandName));
  const spaced = hardenText(text);
  if (brand.length < 2 || brand === "otro" || !spaced) return false;

  return piecesOf(spaced).some((piece) => {
    if (piece === brand) return true;
    if (!piece.startsWith(brand)) return false;
    return brandSuffixOk(piece.slice(brand.length));
  });
}

/** Junta el texto y quita la s final de cada palabra. "Tarjetas Madre" y "tarjeta-madre" coinciden. */
export function foldedIncludes(haystack: unknown, needle: unknown): boolean {
  const fold = (value: unknown) =>
    hardenText(value)
      .split(" ")
      .filter(Boolean)
      .map((token) => (token.length > 3 && token.endsWith("s") ? token.slice(0, -1) : token))
      .join("");
  const text = fold(haystack);
  const term = fold(needle);
  return term.length >= 4 && text.includes(term);
}

/** "LGA 1700" encuentra "LGA-1700" y "lga1700". */
export function looseIncludes(haystack: unknown, needle: unknown): boolean {
  const text = hardenText(haystack);
  const term = hardenText(needle);
  if (!term) return true;
  if (!text) return false;
  if (text.includes(term)) return true;
  const compactTerm = compact(term);
  return compactTerm.length >= 3 && compact(text).includes(compactTerm);
}
