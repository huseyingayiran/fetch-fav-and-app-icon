import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { discoverIcons } from "@/lib/icons";
import { CORS_HEADERS, corsOptions } from "@/app/api/cors";

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "discover_icons",
      {
        title: "Discover site icons",
        description:
          "Discover favicons, apple-touch-icons, web-manifest icons, and Open Graph images for a given website. Returns a list of absolute URLs along with their rel, sizes, and MIME type.",
        inputSchema: {
          url: z
            .string()
            .min(1)
            .describe("Website URL or domain, e.g. 'spotify.com' or 'https://github.com'"),
        },
      },
      async ({ url }) => {
        const icons = await discoverIcons(url);
        return {
          content: [{ type: "text", text: JSON.stringify({ icons }, null, 2) }],
        };
      },
    );
  },
  {},
  {
    basePath: "/api",
    maxDuration: 60,
  },
);

function withCors(res: Response) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export async function GET(req: Request) {
  return withCors(await handler(req));
}

export async function POST(req: Request) {
  return withCors(await handler(req));
}

export async function DELETE(req: Request) {
  return withCors(await handler(req));
}

export function OPTIONS() {
  return corsOptions();
}
