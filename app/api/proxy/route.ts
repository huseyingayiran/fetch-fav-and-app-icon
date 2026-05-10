import { NextRequest, NextResponse } from "next/server";
import { CORS_HEADERS, corsOptions } from "@/app/api/cors";

export function OPTIONS() {
  return corsOptions();
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("url");
  const download = req.nextUrl.searchParams.get("download") === "1";

  if (!raw) return NextResponse.json({ error: "url required" }, { status: 400 });

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return NextResponse.json({ error: "invalid url" }, { status: 400 });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return NextResponse.json({ error: "only http(s) allowed" }, { status: 400 });
  }

  try {
    const upstream = await fetch(parsed.href, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!upstream.ok) {
      return NextResponse.json({ error: `upstream ${upstream.status}` }, { status: 502 });
    }

    const contentType = upstream.headers.get("content-type") ?? "application/octet-stream";
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400",
      ...CORS_HEADERS,
    };

    if (download) {
      const filename = parsed.pathname.split("/").pop() || "icon";
      headers["Content-Disposition"] = `attachment; filename="${filename}"`;
    }

    return new NextResponse(upstream.body, { headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : "fetch failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
