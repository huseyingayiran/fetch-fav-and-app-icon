import { NextRequest, NextResponse } from "next/server";
import { discoverIcons } from "@/lib/icons";
import { CORS_HEADERS, corsOptions } from "@/app/api/cors";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(req: NextRequest) {
  try {
    const { url } = (await req.json()) as { url?: string };
    if (!url?.trim()) {
      return NextResponse.json({ error: "url is required" }, { status: 400, headers: CORS_HEADERS });
    }
    const normalized = url.startsWith("http") ? url : `https://${url}`;
    new URL(normalized);
    const icons = await discoverIcons(url);
    return NextResponse.json({ icons }, { headers: CORS_HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500, headers: CORS_HEADERS });
  }
}
