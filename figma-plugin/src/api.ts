import type { IconResult } from "./types";

export const API_BASE = "https://fetch-fav-and-app-icon.vercel.app";

export async function discover(url: string): Promise<IconResult[]> {
  const res = await fetch(`${API_BASE}/api/icons`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    const { error } = (await res.json()) as { error: string };
    throw new Error(error ?? `HTTP ${res.status}`);
  }
  const { icons } = (await res.json()) as { icons: IconResult[] };
  return icons;
}

export function proxyUrl(url: string, download = false): string {
  const p = `${API_BASE}/api/proxy?url=${encodeURIComponent(url)}`;
  return download ? `${p}&download=1` : p;
}

export function isIco(icon: IconResult): boolean {
  return (
    icon.type === "image/x-icon" ||
    icon.type === "image/vnd.microsoft.icon" ||
    icon.url.toLowerCase().endsWith(".ico")
  );
}

export function isSvg(icon: IconResult): boolean {
  return icon.type === "image/svg+xml" || icon.url.toLowerCase().endsWith(".svg");
}

export function parseSizes(sizes?: string): { w: number; h: number } | null {
  if (!sizes) return null;
  const m = sizes.match(/(\d+)x(\d+)/i);
  if (!m) return null;
  return { w: parseInt(m[1], 10), h: parseInt(m[2], 10) };
}
