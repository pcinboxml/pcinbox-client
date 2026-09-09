/** Timeout único para mutaciones de carrito (eliminar / vaciar / qty / sucursal). */
export const CART_MUTATION_TIMEOUT_MS = 20_000;

export const CART_MUTATION_TIMEOUT_MESSAGE =
  "La operación del carrito tardó demasiado. Revisa tu conexión e inténtalo de nuevo.";

export function withCartMutationTimeout<T>(
  promise: Promise<T>,
  message = CART_MUTATION_TIMEOUT_MESSAGE,
  ms = CART_MUTATION_TIMEOUT_MS,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(message));
    }, ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
