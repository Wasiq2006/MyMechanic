import { connection, NextResponse } from "next/server";

const DEV_API_FALLBACK = "http://localhost:8000";

function resolveApiBaseUrl(): string | null {
  const boundUrl = process.env.API_URL?.trim();
  if (boundUrl) {
    return boundUrl;
  }
  if (process.env.NODE_ENV === "development") {
    return DEV_API_FALLBACK;
  }
  return null;
}

/**
 * Forward a server-side request to the internal FastAPI service using the
 * runtime `API_URL` Vercel service binding (with a dev-only localhost fallback).
 */
export async function forwardToApi(
  path: string,
  init: RequestInit = {},
): Promise<NextResponse> {
  await connection();

  const rawBaseUrl = resolveApiBaseUrl();
  if (!rawBaseUrl) {
    return NextResponse.json(
      {
        detail:
          "API_URL service binding is not configured. Ensure the web -> api binding is enabled in Vercel Services.",
      },
      { status: 503 },
    );
  }

  const normalizedBase = rawBaseUrl.endsWith("/") ? rawBaseUrl : `${rawBaseUrl}/`;
  const targetPath = path.replace(/^\/+/, "");
  const targetUrl = new URL(targetPath, normalizedBase);

  try {
    const upstream = await fetch(targetUrl, {
      ...init,
      cache: "no-store",
    });

    const contentType =
      upstream.headers.get("content-type") ?? "application/json";
    const bodyText = await upstream.text();

    return new NextResponse(bodyText, {
      status: upstream.status,
      headers: {
        "Content-Type": contentType,
      },
    });
  } catch {
    return NextResponse.json(
      { detail: "Failed to reach the internal AI analysis service." },
      { status: 502 },
    );
  }
}
