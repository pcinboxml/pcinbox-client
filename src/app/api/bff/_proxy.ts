import { NextRequest, NextResponse } from "next/server";

export const BFF_COOKIE = "pcinbox_bff";
export const API_AUTH_COOKIE = "pcinbox_auth";

function readToken(req: NextRequest): string | null {
  const bff = req.cookies.get(BFF_COOKIE)?.value?.trim();
  if (bff && bff !== "null" && bff !== "undefined") return bff;
  const api = req.cookies.get(API_AUTH_COOKIE)?.value?.trim();
  if (api && api !== "null" && api !== "undefined") return api;
  return null;
}

export async function proxyToBackend(
  req: NextRequest,
  backendBase: string,
  pathParts: string[],
) {
  const base = backendBase.replace(/\/$/, "");
  const path = pathParts.map(encodeURIComponent).join("/");
  const incoming = new URL(req.url);
  const target = `${base}/${path}${incoming.search}`;

  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const clientMarker = req.headers.get("x-pcinbox-client");
  if (clientMarker) headers.set("x-pcinbox-client", clientMarker);
  else headers.set("x-pcinbox-client", "1");

  const auth = req.headers.get("authorization");
  const token = readToken(req);
  if (auth?.startsWith("Bearer ")) {
    headers.set("authorization", auth);
  } else if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }

  const init: RequestInit = {
    method: req.method,
    headers,
    redirect: "manual",
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    const body = await req.arrayBuffer();
    if (body.byteLength) init.body = body;
  }

  const upstream = await fetch(target, init);
  const outHeaders = new Headers();
  const passThrough = ["content-type", "cache-control", "content-disposition"];
  for (const key of passThrough) {
    const value = upstream.headers.get(key);
    if (value) outHeaders.set(key, value);
  }

  // Reenviar Set-Cookie del API (Domain compartido en QA/PROD).
  const setCookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : [];
  for (const cookie of setCookies) {
    outHeaders.append("set-cookie", cookie);
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: outHeaders,
  });
}

export function bffCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 3 * 24 * 60 * 60,
  };
}
