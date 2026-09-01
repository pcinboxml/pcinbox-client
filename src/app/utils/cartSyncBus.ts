/** Notifica mutaciones del carrito sin acoplar hooks entre sí. */
type CartSyncListener = () => void;

const listeners = new Set<CartSyncListener>();

let mutationEpoch = 0;

export function getCartMutationEpoch(): number {
  return mutationEpoch;
}

export function bumpCartMutationEpoch(): number {
  mutationEpoch += 1;
  listeners.forEach((listener) => listener());
  return mutationEpoch;
}

export function subscribeCartMutation(listener: CartSyncListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
