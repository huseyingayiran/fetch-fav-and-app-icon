import { NextRequest, NextResponse } from "next/server";
import { discoverIcons } from "@/lib/icons";

export async function POST(req: NextRequest) {
  try {
    const { url } = (await req.json()) as { url?: string };
    if (!url?.trim()) {
      return NextResponse.json({ error: "url is required" }, { status: 400 });
    }
    // Validate
    const normalized = url.startsWith("http") ? url : `https://${url}`;
    new URL(normalized); // throws if invalid
    const icons = await discoverIcons(url);
    return NextResponse.json({ icons });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
