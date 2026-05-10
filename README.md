# Favicon & App Icon Fetcher

Enter any URL and instantly discover, preview, and download all its favicons and app icons.

**Live app:** https://fetch-fav-and-app-icon.vercel.app

## Features

- Discovers icons from HTML `<link>` tags, web app manifests, OG/MS tile meta tags, and common paths (`/favicon.ico`, `/apple-touch-icon.png`, etc.)
- Per-icon download and copy-to-clipboard
- Download all icons as a ZIP

## Development

```bash
pnpm dev       # start dev server
pnpm build     # production build
pnpm typecheck # type check
```

> Use `pnpm` — the project has a `pnpm-lock.yaml` and mixing package managers will cause conflicts.

## Stack

- Next.js 16 (App Router)
- Tailwind CSS v4 + shadcn/ui
- jszip for client-side ZIP bundling
- Vercel Analytics
