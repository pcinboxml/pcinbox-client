export function sanitizeErrorMessage(message: string | null | undefined): string {
  if (!message) return "";
  
  let sanitized = message;
  // Reemplazar nombres de proveedores por términos genéricos
  sanitized = sanitized.replace(/dicotech/ig, "el almacén");
  sanitized = sanitized.replace(/techsmart/ig, "el almacén");
  
  // Opcional: Arreglar gramática si queda "Stock el almacén insuficiente" -> "Stock del almacén insuficiente"
  sanitized = sanitized.replace(/Stock el almacén/ig, "Stock del almacén");
  sanitized = sanitized.replace(/en el almacén insuficiente/ig, "insuficiente en el almacén");
  
  return sanitized;
}
