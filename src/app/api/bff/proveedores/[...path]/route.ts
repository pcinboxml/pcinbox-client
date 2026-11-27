import { NextRequest } from "next/server";
import { publicEnv } from "@/app/config/env";
import { proxyToBackend } from "../../_proxy";

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxyToBackend(req, publicEnv.apiUrlProveedor, path);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
