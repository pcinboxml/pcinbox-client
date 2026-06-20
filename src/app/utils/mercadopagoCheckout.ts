export function resolveMercadoPagoCheckoutUrl(data?: {
  checkout_url?: string | null;
  sandbox_init_point?: string | null;
  init_point?: string | null;
  is_sandbox?: boolean;
} | null): string {
  if (!data) return "";

  if (data.checkout_url?.trim()) {
    return data.checkout_url.trim();
  }

  if (data.is_sandbox === true) {
    return (
      data.sandbox_init_point?.trim() ||
      data.init_point?.trim() ||
      ""
    );
  }

  return (
    data.init_point?.trim() ||
    data.sandbox_init_point?.trim() ||
    ""
  );
}
