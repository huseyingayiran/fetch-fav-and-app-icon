import {
  Button,
  Container,
  Divider,
  IconButton,
  IconWarning32,
  LoadingIndicator,
  Stack,
  Text,
  Textbox,
  VerticalSpace,
  Banner,
  Bold,
  Inline,
  render,
} from "@create-figma-plugin/ui";
import { h, Fragment } from "preact";
import { useState } from "preact/hooks";
import { discover, proxyUrl, isIco, isSvg, parseSizes, API_BASE } from "./api";
import type { IconResult, PluginMessage } from "./types";

function sendMessage(msg: PluginMessage) {
  parent.postMessage({ pluginMessage: msg }, "*");
}

function App() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [inserting, setInserting] = useState<string | null>(null);
  const [icons, setIcons] = useState<IconResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFetch() {
    if (!url.trim()) return;
    setLoading(true);
    setError(null);
    setIcons(null);
    try {
      const results = await discover(url.trim());
      setIcons(results);
      if (results.length === 0) setError("No icons found for this URL.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  async function handleInsert(icon: IconResult) {
    if (isIco(icon)) {
      sendMessage({ type: "NOTIFY", message: "ICO format is not supported by Figma. Try another icon." });
      return;
    }
    setInserting(icon.url);
    try {
      if (isSvg(icon)) {
        const res = await fetch(proxyUrl(icon.url));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const svg = await res.text();
        const name = labelFor(icon);
        sendMessage({ type: "INSERT_SVG", svg, name });
      } else {
        const res = await fetch(proxyUrl(icon.url));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const { w, h: height } = await resolveSize(icon, buf);
        const name = labelFor(icon);
        sendMessage({ type: "INSERT", bytes, name, width: w, height });
      }
    } catch (e) {
      sendMessage({ type: "NOTIFY", message: `Insert failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setInserting(null);
    }
  }

  async function handleInsertAll() {
    if (!icons) return;
    for (const icon of icons) {
      await handleInsert(icon);
    }
  }

  return (
    <Fragment>
      <Container space="medium">
        <VerticalSpace space="medium" />
        <Text>Enter any website URL to discover its favicons and app icons, then insert them directly onto the canvas.</Text>
        <VerticalSpace space="small" />
        <Stack space="small">
          <Textbox
            placeholder="github.com"
            value={url}
            onValueInput={setUrl}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key === "Enter") handleFetch();
            }}
          />
          <Button fullWidth disabled={!url.trim() || loading} onClick={handleFetch}>
            {loading ? "Fetching…" : "Fetch Icons"}
          </Button>
        </Stack>
        <VerticalSpace space="medium" />
      </Container>

      {loading && (
        <Container space="medium">
          <LoadingIndicator />
          <VerticalSpace space="medium" />
        </Container>
      )}

      {error && !loading && (
        <Container space="medium">
          <Banner icon={<IconWarning32 />}>{error}</Banner>
          <VerticalSpace space="medium" />
        </Container>
      )}

      {icons && icons.length > 0 && !loading && (
        <Fragment>
          <Divider />
          <Container space="medium">
            <VerticalSpace space="small" />
            <Stack space="extraSmall">
              <Inline space="small">
                <Text>
                  <Bold>{icons.length}</Bold> icon{icons.length !== 1 ? "s" : ""} found
                </Text>
                <Button secondary onClick={handleInsertAll} disabled={inserting !== null}>
                  Insert all
                </Button>
              </Inline>
            </Stack>
            <VerticalSpace space="small" />
          </Container>
          <Divider />

          {icons.map((icon) => (
            <IconRow
              key={icon.url}
              icon={icon}
              onInsert={handleInsert}
              isInserting={inserting === icon.url}
              disabled={inserting !== null}
            />
          ))}

          <VerticalSpace space="medium" />
        </Fragment>
      )}
    </Fragment>
  );
}

function IconRow({
  icon,
  onInsert,
  isInserting,
  disabled,
}: {
  icon: IconResult;
  onInsert: (icon: IconResult) => void;
  isInserting: boolean;
  disabled: boolean;
}) {
  const ico = isIco(icon);
  const label = labelFor(icon);

  return (
    <Fragment>
      <Container space="medium">
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
          <div
            style={{
              width: 40,
              height: 40,
              flexShrink: 0,
              borderRadius: 4,
              background: "var(--figma-color-bg-secondary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {ico ? (
              <span style={{ fontSize: 10, color: "var(--figma-color-text-secondary)" }}>ICO</span>
            ) : (
              <img
                src={`${API_BASE}/api/proxy?url=${encodeURIComponent(icon.url)}`}
                style={{ maxWidth: 36, maxHeight: 36, objectFit: "contain" }}
                loading="lazy"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
            )}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <Text>
              <Bold>{label}</Bold>
            </Text>
            <Text>
              <span
                style={{
                  fontSize: 11,
                  color: "var(--figma-color-text-secondary)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  display: "block",
                }}
              >
                {icon.url.replace(/^https?:\/\//, "")}
              </span>
            </Text>
          </div>

          {ico ? (
            <IconButton disabled title="ICO format not supported in Figma" onClick={() => {}}>
              <IconWarning32 />
            </IconButton>
          ) : (
            <Button secondary disabled={disabled} onClick={() => onInsert(icon)}>
              {isInserting ? "…" : "Insert"}
            </Button>
          )}
        </div>
      </Container>
      <Divider />
    </Fragment>
  );
}

function labelFor(icon: IconResult): string {
  const parts: string[] = [icon.rel];
  if (icon.sizes) parts.push(icon.sizes);
  return parts.join(" · ");
}

async function resolveSize(
  icon: IconResult,
  buf: ArrayBuffer
): Promise<{ w: number; h: number }> {
  const parsed = parseSizes(icon.sizes);
  if (parsed) return { w: parsed.w, h: parsed.h };

  try {
    const blob = new Blob([buf]);
    const bmp = await createImageBitmap(blob);
    const { width, height } = bmp;
    bmp.close();
    return { w: width || 64, h: height || 64 };
  } catch {
    return { w: 64, h: 64 };
  }
}

export default render(App);
