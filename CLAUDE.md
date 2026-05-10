# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # start dev server with Turbopack
pnpm build        # production build
pnpm typecheck    # tsc --noEmit
pnpm lint         # eslint
pnpm format       # prettier write
```

**Always use `pnpm`.** The project uses `pnpm-lock.yaml`; running `npm` or `yarn` will cause peer dependency conflicts.

Add shadcn components with:
```bash
pnpm dlx shadcn@latest add <component>
```

## Architecture

**Single-page tool** — no auth, no database, no state management library.

### Request flow

1. Browser `POST /api/icons` with `{ url }` → server calls `lib/icons.ts` → returns `IconResult[]`
2. Browser renders each icon via `GET /api/proxy?url=...` (needed to bypass CORS on remote icon hosts)
3. Downloads: anchor tag pointing at `/api/proxy?url=...&download=1` (sets `Content-Disposition: attachment`)
4. Copy to clipboard: fetch proxy URL → `blob()` → `navigator.clipboard.write(ClipboardItem)` — only works for PNG/JPEG/GIF/WebP/AVIF; other formats (ICO, SVG) show a disabled button
5. ZIP: `jszip` bundles all icons fetched via the proxy on the client

### Icon discovery (`lib/icons.ts`)

`discoverIcons(url)` runs three strategies in parallel after fetching the page HTML:
- **HTML parsing** — regex over `<link rel="...">` (icon rels + mask-icon + fluid-icon) and `<meta>` (OG image, MS tile)
- **Web app manifest** — if a `<link rel="manifest">` is found, fetches it and pulls `icons[]`
- **Common path probing** — HEAD requests to `/favicon.ico`, `/favicon.png`, `/apple-touch-icon.png`, `/apple-touch-icon-precomposed.png`

Results are deduplicated by absolute URL and returned as `{ url, rel, sizes?, type? }`.

### Key files

| File | Purpose |
|------|---------|
| `lib/icons.ts` | Icon discovery logic (pure, no Next.js deps — easy to test) |
| `app/api/icons/route.ts` | POST endpoint wrapping `discoverIcons` |
| `app/api/proxy/route.ts` | Streaming image proxy with optional `Content-Disposition` |
| `app/page.tsx` | Entire UI — client component, no sub-routes |
| `app/layout.tsx` | Fonts, ThemeProvider, Sonner Toaster, Vercel Analytics |

### UI stack

- **shadcn/ui** (style: `radix-nova`) with Tailwind CSS v4 — add components via CLI, not by hand
- **lucide-react** for icons
- **sonner** for toasts
- **next-themes** for dark mode (toggle with `d` key, wired in `ThemeProvider`)
