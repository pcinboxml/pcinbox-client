export class CatalogBusyError extends Error {
  constructor() {
    super("El catálogo del armado está ocupado.");
    this.name = "CatalogBusyError";
  }
}

export class CatalogAbortedError extends Error {
  constructor() {
    super("La consulta del armado se canceló.");
    this.name = "CatalogAbortedError";
  }
}

type Limits = {
  maxActive: number;
  maxQueue: number;
  cacheSize: number;
  ipLimit: number;
  ipWindowMs: number;
};

const DEFAULT_LIMITS: Limits = {
  maxActive: 3,
  maxQueue: 40,
  cacheSize: 250,
  ipLimit: 20,
  ipWindowMs: 10_000,
};

type Waiter = {
  signal?: AbortSignal;
  resolve: () => void;
  reject: (error: Error) => void;
  onAbort?: () => void;
};

let limits: Limits = { ...DEFAULT_LIMITS };
let active = 0;
let generation = "";
const queue: Waiter[] = [];
const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();
const ipHits = new Map<string, number[]>();

function generationOf(key: string): string {
  return key.slice(0, key.indexOf("|"));
}

function remember(key: string, value: unknown) {
  const nextGeneration = generationOf(key);
  if (!nextGeneration) return;
  if (generation && Number(nextGeneration) < Number(generation)) return;
  if (nextGeneration !== generation) {
    cache.clear();
    generation = nextGeneration;
  }
  cache.delete(key);
  cache.set(key, value);
  while (cache.size > limits.cacheSize) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function takeIpBudget(ip: string): boolean {
  const now = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((time) => now - time < limits.ipWindowMs);
  if (recent.length >= limits.ipLimit) {
    ipHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 2000) {
    for (const [key, times] of ipHits) {
      if (times.every((time) => now - time >= limits.ipWindowMs)) ipHits.delete(key);
    }
  }
  return true;
}

function acquire(signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new CatalogAbortedError());
  if (active < limits.maxActive) {
    active += 1;
    return Promise.resolve();
  }
  if (queue.length >= limits.maxQueue) {
    return Promise.reject(new CatalogBusyError());
  }
  return new Promise((resolve, reject) => {
    const entry: Waiter = { signal, resolve: () => resolve(), reject };
    const onAbort = () => {
      const index = queue.indexOf(entry);
      if (index >= 0) queue.splice(index, 1);
      reject(new CatalogAbortedError());
    };
    entry.onAbort = onAbort;
    queue.push(entry);
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
  });
}

function release() {
  active = Math.max(0, active - 1);
  while (queue.length > 0) {
    const next = queue.shift();
    if (!next) return;
    if (next.signal) next.signal.removeEventListener("abort", next.onAbort ?? (() => undefined));
    if (next.signal?.aborted) {
      next.reject(new CatalogAbortedError());
      continue;
    }
    active += 1;
    next.resolve();
    return;
  }
}

/**
 * Varias peticiones iguales comparten un cálculo. El resultado vive mientras
 * el catálogo no se renueve. Un origen no puede llenar la fila él solo.
 */
export function shareBuilderQuery<T>(options: {
  key: string;
  ip: string;
  signal?: AbortSignal;
  compute: () => Promise<T>;
}): Promise<T> {
  const cached = cache.get(options.key);
  if (cached !== undefined && generationOf(options.key) === generation) {
    return Promise.resolve(cached as T);
  }
  const pending = inflight.get(options.key);
  if (pending) return pending as Promise<T>;
  if (!takeIpBudget(options.ip)) return Promise.reject(new CatalogBusyError());

  const promise = (async () => {
    await acquire(options.signal);
    try {
      if (options.signal?.aborted) throw new CatalogAbortedError();
      const value = await options.compute();
      remember(options.key, value);
      return value;
    } finally {
      release();
    }
  })();

  inflight.set(options.key, promise);
  void promise.finally(() => {
    if (inflight.get(options.key) === promise) inflight.delete(options.key);
  }).catch(() => undefined);
  return promise;
}

export function configureBuilderCatalogGuard(partial: Partial<Limits>) {
  limits = { ...limits, ...partial };
}

export function resetBuilderCatalogGuard() {
  queue.splice(0).forEach((waiter) => {
    if (waiter.signal) waiter.signal.removeEventListener("abort", waiter.onAbort ?? (() => undefined));
    waiter.reject(new CatalogAbortedError());
  });
  active = 0;
  generation = "";
  cache.clear();
  inflight.clear();
  ipHits.clear();
  limits = { ...DEFAULT_LIMITS };
}
