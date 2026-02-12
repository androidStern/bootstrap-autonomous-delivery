import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

import { buildRunTrace, listRuns } from "./smithers-trace";

const rootDir = resolve(process.env.SMITHERS_ROOT_DIR ?? process.cwd());
const distDir = join(rootDir, ".smithers", "visualizer-dist");
const clientDir = join(import.meta.dir, "client");
const mainEntry = join(import.meta.dir, "client", "main.tsx");

const PORT = Number(process.env.SMITHERS_VIZ_PORT ?? "3313");

const contentTypes: Record<string, string> = {
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function jsonResponse(data: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(init.headers ?? {}),
    },
  });
}

function clientHtml(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Smithers Agent Prism</title>
    <link rel="stylesheet" href="/static/app.css" />
    <link rel="stylesheet" href="/static/agent-prism-theme.css" />
    <link rel="stylesheet" href="/static/agent-prism.generated.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/main.js"></script>
  </body>
</html>`;
}

async function buildClientBundle(): Promise<void> {
  await mkdir(distDir, { recursive: true });

  const result = await Bun.build({
    entrypoints: [mainEntry],
    outdir: distDir,
    target: "browser",
    format: "esm",
    minify: false,
    sourcemap: "linked",
    splitting: true,
    naming: {
      entry: "[name].js",
      chunk: "chunks/[name]-[hash].js",
      asset: "assets/[name]-[hash].[ext]",
    },
  });

  if (!result.success) {
    const errors = result.logs.map((log) => log.message).join("\n");
    throw new Error(`Visualizer client build failed:\n${errors}`);
  }
}

async function fileResponse(pathname: string): Promise<Response> {
  const filePath = join(distDir, pathname.replace(/^\//, ""));
  if (!filePath.startsWith(distDir)) {
    return new Response("Forbidden", { status: 403 });
  }
  if (!existsSync(filePath)) {
    return new Response("Not found", { status: 404 });
  }

  const body = await readFile(filePath);
  const extension = extname(filePath);
  return new Response(body, {
    headers: {
      "content-type": contentTypes[extension] ?? "application/octet-stream",
      "cache-control": "no-store",
    },
  });
}

async function staticCssResponse(pathname: string): Promise<Response> {
  const staticName = pathname.replace("/static/", "");
  const whitelist = new Set(["app.css", "agent-prism-theme.css", "agent-prism.generated.css"]);
  if (!whitelist.has(staticName)) {
    return new Response("Not found", { status: 404 });
  }
  const filePath = join(clientDir, staticName);
  if (!existsSync(filePath)) {
    return new Response("Not found", { status: 404 });
  }

  const body = await readFile(filePath);
  const cssType = contentTypes[".css"] ?? "text/css; charset=utf-8";
  return new Response(body, {
    headers: {
      "content-type": cssType,
      "cache-control": "no-store",
    },
  });
}

await buildClientBundle();

const server = Bun.serve({
  port: PORT,
  idleTimeout: 30,
  fetch: async (request) => {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/api/runs") {
      return jsonResponse(listRuns(rootDir));
    }

    if (pathname.startsWith("/api/runs/")) {
      const runId = decodeURIComponent(pathname.replace("/api/runs/", "").trim());
      if (!runId) {
        return jsonResponse({ error: "run id is required" }, { status: 400 });
      }
      return jsonResponse(buildRunTrace(rootDir, runId));
    }

    if (pathname === "/api/health") {
      return jsonResponse({ ok: true });
    }

    if (pathname.startsWith("/static/")) {
      return staticCssResponse(pathname);
    }

    if (
      pathname === "/main.js" ||
      pathname.startsWith("/chunks/") ||
      pathname.startsWith("/assets/") ||
      pathname.endsWith(".map")
    ) {
      return fileResponse(pathname);
    }

    if (pathname === "/favicon.ico") {
      return new Response(null, { status: 204 });
    }

    const htmlType = contentTypes[".html"] ?? "text/html; charset=utf-8";
    return new Response(clientHtml(), {
      headers: {
        "content-type": htmlType,
      },
    });
  },
});

console.log(`Smithers Agent Prism running at http://localhost:${server.port}`);
