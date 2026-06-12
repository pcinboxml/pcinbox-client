export function isTokenExpired(token: string | null | undefined): boolean {
  if (!token) return true;

  try {
    const payloadBase64 = token.split(".")[1];
    const decodedPayload = JSON.parse(atob(payloadBase64)) as { exp: number };
    const currentTime = Math.floor(Date.now() / 1000);
    return decodedPayload.exp < currentTime;
  } catch {
    return true;
  }
}
