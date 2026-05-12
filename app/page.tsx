"use client";

import { useCallback, useEffect, useState } from "react";
import JSZip from "jszip";
import { toast } from "sonner";
import { Download, Copy, Archive, Search, Plug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface IconResult {
  url: string;
  rel: string;
  sizes?: string;
  type?: string;
}

const COPYABLE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"];

function proxyUrl(url: string, download = false) {
  const p = `/api/proxy?url=${encodeURIComponent(url)}`;
  return download ? p + "&download=1" : p;
}

function iconFilename(ic: IconResult) {
  const name = ic.url.split("/").pop()?.split("?")[0] || "icon";
  return name;
}

function IconCard({ ic }: { ic: IconResult }) {
  const [copying, setCopying] = useState(false);
  const canCopy = !ic.type || COPYABLE_TYPES.includes(ic.type);

  async function handleCopy() {
    setCopying(true);
    try {
      const res = await fetch(proxyUrl(ic.url));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const type = blob.type || "image/png";
      if (!COPYABLE_TYPES.includes(type)) {
        toast.error("This image format cannot be copied to clipboard.");
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
      toast.success("Copied to clipboard!");
    } catch (e) {
      toast.error("Copy failed: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setCopying(false);
    }
  }

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="bg-muted flex h-36 items-center justify-center p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={proxyUrl(ic.url)}
          alt={ic.rel}
          className="max-h-full max-w-full object-contain"
          onError={(e) => {
            (e.target as HTMLImageElement).style.opacity = "0.3";
          }}
        />
      </div>
      <CardContent className="flex flex-1 flex-col gap-2 p-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium" title={iconFilename(ic)}>
            {iconFilename(ic)}
          </p>
          <p className="text-muted-foreground text-xs">
            {ic.rel}
            {ic.sizes ? ` · ${ic.sizes}` : ""}
          </p>
        </div>
        <div className="mt-auto flex gap-1.5">
          <Button asChild size="sm" variant="outline" className="flex-1 text-xs">
            <a href={proxyUrl(ic.url, true)} download={iconFilename(ic)}>
              <Download className="mr-1 h-3 w-3" />
              Download
            </a>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 text-xs"
            onClick={handleCopy}
            disabled={copying || !canCopy}
            title={!canCopy ? "This format cannot be copied to clipboard" : undefined}
          >
            <Copy className="mr-1 h-3 w-3" />
            {copying ? "Copying…" : "Copy"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Page() {
  const [inputUrl, setInputUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [icons, setIcons] = useState<IconResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [queriedHost, setQueriedHost] = useState("");
  const [mcpUrl, setMcpUrl] = useState("/api/mcp");

  useEffect(() => {
    void Promise.resolve().then(() => setMcpUrl(`${window.location.origin}/api/mcp`));
  }, []);

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied!`);
    } catch (e) {
      toast.error("Copy failed: " + (e instanceof Error ? e.message : String(e)));
    }
  }

  const runSearch = useCallback(async (rawUrl: string) => {
    const url = rawUrl.trim();
    if (!url) return;
    setLoading(true);
    setError(null);
    setIcons(null);
    try {
      const normalized = url.startsWith("http") ? url : `https://${url}`;
      setQueriedHost(new URL(normalized).hostname);
    } catch {
      setQueriedHost(url);
    }
    try {
      const res = await fetch("/api/icons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await res.json()) as { icons?: IconResult[]; error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? `HTTP ${res.status}`);
      setIcons(data.icons ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    void runSearch(inputUrl);
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (!q?.trim()) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("q");
    window.history.replaceState(null, "", url.pathname + url.hash);
    void (async () => {
      setInputUrl(q);
      await runSearch(q);
    })();
  }, [runSearch]);

  async function handleZip() {
    if (!icons?.length) return;
    setZipping(true);
    const zip = new JSZip();
    const used = new Set<string>();
    await Promise.allSettled(
      icons.map(async (ic) => {
        try {
          const res = await fetch(proxyUrl(ic.url));
          if (!res.ok) return;
          const blob = await res.blob();
          let name = iconFilename(ic);
          if (used.has(name)) {
            const ext = name.includes(".") ? "." + name.split(".").pop() : "";
            const base = name.slice(0, name.length - ext.length);
            let i = 1;
            while (used.has(`${base}-${i}${ext}`)) i++;
            name = `${base}-${i}${ext}`;
          }
          used.add(name);
          zip.file(name, blob);
        } catch {
          // skip failed icons
        }
      }),
    );
    try {
      const blob = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${queriedHost || "icons"}-icons.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success("ZIP downloaded!");
    } catch (err) {
      toast.error("ZIP failed: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setZipping(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="mb-1 text-2xl font-semibold">Favicon & App Icon Fetcher</h1>
      <p className="text-muted-foreground mb-8 text-sm">
        Enter any URL to discover and download its icons.
      </p>

      <form onSubmit={handleSearch} className="mb-8 flex gap-2">
        <Input
          placeholder="https://example.com"
          value={inputUrl}
          onChange={(e) => setInputUrl(e.target.value)}
          className="flex-1"
        />
        <Button type="submit" disabled={loading}>
          <Search className="mr-2 h-4 w-4" />
          {loading ? "Searching…" : "Search"}
        </Button>
      </form>

      {error && (
        <div className="bg-destructive/10 text-destructive mb-6 rounded-md px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-36 w-full rounded-xl" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      )}

      {!loading && icons !== null && (
        <>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-muted-foreground text-sm">
              {icons.length} icon{icons.length !== 1 ? "s" : ""} found for{" "}
              <span className="text-foreground font-medium">{queriedHost}</span>
            </p>
            {icons.length > 0 && (
              <Button variant="outline" size="sm" onClick={handleZip} disabled={zipping}>
                <Archive className="mr-2 h-4 w-4" />
                {zipping ? "Zipping…" : "Download all as ZIP"}
              </Button>
            )}
          </div>

          {icons.length === 0 ? (
            <p className="text-muted-foreground py-12 text-center text-sm">
              No icons found for this URL.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {icons.map((ic) => (
                <IconCard key={ic.url} ic={ic} />
              ))}
            </div>
          )}
        </>
      )}

      <McpFooter mcpUrl={mcpUrl} onCopy={copyText} />
    </main>
  );
}

function McpFooter({
  mcpUrl,
  onCopy,
}: {
  mcpUrl: string;
  onCopy: (text: string, label: string) => void;
}) {
  const claudeConfig = JSON.stringify(
    {
      mcpServers: {
        "fetch-fav-and-app-icon": {
          command: "npx",
          args: ["-y", "mcp-remote", mcpUrl],
        },
      },
    },
    null,
    2,
  );

  return (
    <footer className="mt-16 border-t pt-8">
      <div className="mb-3 flex items-center gap-2">
        <Plug className="h-4 w-4" />
        <h2 className="text-sm font-medium">Use from your LLM (MCP)</h2>
      </div>
      <p className="text-muted-foreground mb-3 text-sm">
        Connect any MCP-compatible client (Claude Desktop, Claude.ai, Cursor, …) and call the{" "}
        <code className="bg-muted rounded px-1 py-0.5 text-xs">discover_icons</code> tool.
      </p>
      <div className="mb-3 flex items-center gap-2">
        <code className="bg-muted flex-1 truncate rounded px-3 py-2 text-xs">{mcpUrl}</code>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onCopy(mcpUrl, "MCP URL")}
          aria-label="Copy MCP URL"
        >
          <Copy className="mr-1 h-3 w-3" />
          Copy URL
        </Button>
      </div>
      <details className="text-sm">
        <summary className="text-muted-foreground hover:text-foreground cursor-pointer">
          Claude Desktop config snippet
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <pre className="bg-muted overflow-x-auto rounded p-3 text-xs">{claudeConfig}</pre>
          <Button
            size="sm"
            variant="outline"
            className="self-start"
            onClick={() => onCopy(claudeConfig, "Config")}
          >
            <Copy className="mr-1 h-3 w-3" />
            Copy config
          </Button>
        </div>
      </details>
    </footer>
  );
}
