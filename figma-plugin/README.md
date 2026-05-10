# Fetch Favicon & App Icon — Figma Plugin

Paste any website URL and insert its favicons and app icons directly onto the Figma canvas.

## Development

```bash
cd figma-plugin
pnpm install
pnpm build        # one-off build → build/
pnpm watch        # rebuild on change
```

## Loading in Figma Desktop

1. Open Figma Desktop.
2. **Plugins → Development → Import plugin from manifest…**
3. Select `figma-plugin/manifest.json`.
4. Run via **Plugins → Development → Fetch Favicon & App Icon**.

## Publishing

Update version in `package.json`, rebuild, then submit via **Plugins → Development → Publish** in Figma Desktop.
See `PUBLISH.md` for the store tagline, description, and tags.

## API

The plugin calls the deployed Next.js app at `https://fetch-fav-and-app-icon.vercel.app`:

| Endpoint | Purpose |
|----------|---------|
| `POST /api/icons` | Discover all icons for a URL |
| `GET /api/proxy?url=…` | Proxy image bytes (bypasses CORS) |

To point at a local server, edit `src/api.ts` and change `API_BASE`, then rebuild.

## Icon support

| Format | Insert | Notes |
|--------|--------|-------|
| PNG / JPEG / WebP / AVIF / GIF | ✓ | Image-fill rectangle, sized from `sizes` attr or decoded dimensions |
| SVG | ✓ | Native vector node via `createNodeFromSvg` |
| ICO | ✗ | Figma cannot import ICO; warning shown |
