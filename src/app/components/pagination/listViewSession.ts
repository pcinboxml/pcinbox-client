const STORAGE_PREFIX = "pcinbox:list-view:";

export type ListViewSession = {
  page?: number;
  sort?: string;
  scrollY?: number;
  filters?: Record<string, unknown>;
};

export function readListViewSession<T extends ListViewSession>(
  key: string,
): Partial<T> | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as Partial<T>) : null;
  } catch {
    return null;
  }
}

export function writeListViewSession<T extends ListViewSession>(
  key: string,
  patch: Partial<T>,
): void {
  if (typeof window === "undefined") return;

  try {
    const prev = readListViewSession<T>(key) ?? {};
    sessionStorage.setItem(
      `${STORAGE_PREFIX}${key}`,
      JSON.stringify({ ...prev, ...patch }),
    );
  } catch {
    // ignore quota / private mode errors
  }
}

export function saveListViewScroll(key: string): void {
  writeListViewSession(key, { scrollY: window.scrollY });
}

export function restoreListViewScroll(key: string): void {
  const session = readListViewSession(key);
  if (session?.scrollY != null && session.scrollY > 0) {
    window.scrollTo({ top: session.scrollY, behavior: "auto" });
  }
}
