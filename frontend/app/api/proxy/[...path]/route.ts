import { NextRequest, NextResponse } from "next/server";

const ALLOWED_ROOT_PREFIXES = new Set(["api", "health", "ready"]);

function getBackendBaseUrl(): string {
  const configured = process.env.BACKEND_API_URL || "http://127.0.0.1:8000";
  return configured.replace(/\/+$/, "");
}

async function handleProxy(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  if (!path || path.length === 0 || !ALLOWED_ROOT_PREFIXES.has(path[0])) {
    return NextResponse.json({ error: "not_found", message: "Unknown API path." }, { status: 404 });
  }

  const targetUrl = new URL(`${getBackendBaseUrl()}/${path.join("/")}`);
  req.nextUrl.searchParams.forEach((value, key) => {
    targetUrl.searchParams.append(key, value);
  });

  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const cookie = req.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const csrf = req.headers.get("x-csrf-token");
  if (csrf) headers.set("x-csrf-token", csrf);
  const sessionHeader = req.headers.get("x-arena-session");
  if (sessionHeader) headers.set("x-arena-session", sessionHeader);
  const gameToken = req.headers.get("x-game-token");
  if (gameToken) headers.set("x-game-token", gameToken);

  let body: ArrayBuffer | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    body = await req.arrayBuffer();
  }

  try {
    const upstream = await fetch(targetUrl.toString(), {
      method: req.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });

    const respHeaders = new Headers();
    const upstreamCT = upstream.headers.get("content-type");
    if (upstreamCT) respHeaders.set("content-type", upstreamCT);
    const upstreamDisp = upstream.headers.get("content-disposition");
    if (upstreamDisp) respHeaders.set("content-disposition", upstreamDisp);

    // Forward session and CSRF cookies transparently on same-origin
    const setCookies =
      typeof upstream.headers.getSetCookie === "function"
        ? upstream.headers.getSetCookie()
        : [];
    for (const sc of setCookies) {
      respHeaders.append("set-cookie", sc);
    }

    const buf = await upstream.arrayBuffer();
    return new NextResponse(buf, { status: upstream.status, headers: respHeaders });
  } catch {
    return NextResponse.json(
      {
        error: "backend_unavailable",
        message: "Unable to reach the AI Arena backend service. Check that the API server is running.",
      },
      { status: 502 }
    );
  }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const DELETE = handleProxy;
