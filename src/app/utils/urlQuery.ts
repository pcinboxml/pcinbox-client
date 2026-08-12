/**
 * Helpers para sincronizar query (`page`, etc.) con Next App Router
 * de forma que `useSearchParams` (y el routeKey de scroll) se enteren.
 */
export function buildPathWithSearchParams(
  pathname: string,
  params: URLSearchParams,
): string {
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export function withPageParam(
  search: string,
  page: number,
): URLSearchParams {
  const params = new URLSearchParams(search);
  if (page > 1) params.set("page", String(page));
  else params.delete("page");
  return params;
}
