export interface IconResult {
  url: string;
  rel: string;
  sizes?: string;
  type?: string;
}

const ICON_RELS = new Set([
  "icon",
  "shortcut icon",
  "apple-touch-icon",
  "apple-touch-icon-precomposed",
  "mask-icon",
  "fluid-icon",
]);

const COMMON_PATHS = [
  "/favicon.ico",
  "/favicon.png",
  "/apple-touch-icon.png",
  "/apple-touch-icon-precomposed.png",
];

function attr(tag: string, name: string): string | undefined {
  const m = tag.match(new RegExp(`${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
}

function resolve(href: string, base: string): string | null {
  try {
    return new URL(href, base).href;
  } catch {
    return null;
  }
}

async function fetchManifestIcons(manifestUrl: string, base: string): Promise<IconResult[]> {
  try {
    const res = await fetch(manifestUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; IconFetcher/1.0)" },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const json = await res.json() as { icons?: { src: string; sizes?: string; type?: string }[] };
    return (json.icons ?? []).flatMap((ic) => {
      const url = resolve(ic.src, base);
      return url ? [{ url, rel: "manifest", sizes: ic.sizes, type: ic.type }] : [];
    });
  } catch {
    return [];
  }
}

async function probeCommonPaths(origin: string): Promise<IconResult[]> {
  const results = await Promise.allSettled(
    COMMON_PATHS.map(async (p) => {
      const url = origin + p;
      const res = await fetch(url, {
        method: "HEAD",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; IconFetcher/1.0)" },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error("not found");
      return { url, rel: "probe" } as IconResult;
    }),
  );
  return results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
}

export async function discoverIcons(rawUrl: string): Promise<IconResult[]> {
  const normalized = rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`;
  const base = new URL(normalized);
  const origin = base.origin;

  const res = await fetch(normalized, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching page`);
  const html = await res.text();

  const found: IconResult[] = [];
  let manifestUrl: string | null = null;

  // Parse <link> tags
  for (const m of html.matchAll(/<link([^>]+)>/gi)) {
    const tag = m[1];
    const rel = attr(tag, "rel")?.toLowerCase().trim() ?? "";
    if (rel === "manifest") {
      const href = attr(tag, "href");
      if (href) manifestUrl = resolve(href, normalized);
      continue;
    }
    if (!ICON_RELS.has(rel)) continue;
    const href = attr(tag, "href");
    if (!href) continue;
    const url = resolve(href, normalized);
    if (!url) continue;
    found.push({ url, rel, sizes: attr(tag, "sizes"), type: attr(tag, "type") });
  }

  // Parse <meta> tags for MS tile & OG image
  for (const m of html.matchAll(/<meta([^>]+)>/gi)) {
    const tag = m[1];
    const name = (attr(tag, "name") ?? attr(tag, "property") ?? "").toLowerCase();
    if (name === "msapplication-tileimage" || name === "og:image") {
      const content = attr(tag, "content");
      if (!content) continue;
      const url = resolve(content, normalized);
      if (url) found.push({ url, rel: name });
    }
  }

  // Manifest icons
  const [manifestIcons, probed] = await Promise.all([
    manifestUrl ? fetchManifestIcons(manifestUrl, normalized) : Promise.resolve([]),
    probeCommonPaths(origin),
  ]);

  const all = [...found, ...manifestIcons, ...probed];

  // Deduplicate by URL
  const seen = new Set<string>();
  return all.filter((ic) => {
    if (seen.has(ic.url)) return false;
    seen.add(ic.url);
    return true;
  });
}
