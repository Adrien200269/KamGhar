import { headers } from "next/headers";

/**
 * Resolves the base site URL for auth redirects, email verification links, and transactional emails.
 *
 * Resolution order:
 * 1. Request headers (`x-forwarded-host` or `origin` or `host`) - dynamically matches whatever domain the user is visiting.
 * 2. `NEXT_PUBLIC_SITE_URL` - ignored in production if mistakenly set to localhost.
 * 3. `VERCEL_PROJECT_PRODUCTION_URL` (official Vercel production domain e.g. your-app.vercel.app).
 * 4. `VERCEL_URL` (preview deployment domain).
 * 5. Fallback to `http://localhost:3000` for local development.
 */
function isLocalHost(host: string): boolean {
  return (
    host === "localhost" ||
    host.startsWith("localhost:") ||
    host === "127.0.0.1" ||
    host.startsWith("127.0.0.1:")
  );
}

function sanitizeHost(raw: string | null): string | null {
  if (!raw) return null;
  const first = raw.split(",")[0]?.trim() || "";
  if (!/^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(first)) {
    return null;
  }
  return first;
}

function getConfiguredSiteUrl(isProduction: boolean): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    if (!isProduction || !configured.includes("localhost")) {
      const url = configured.startsWith("http") ? configured : `https://${configured}`;
      return url.replace(/\/+$/, "");
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`.replace(/\/+$/, "");
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`.replace(/\/+$/, "");
  }

  return null;
}

export async function getSiteUrl(): Promise<string> {
  const isProduction =
    process.env.NODE_ENV === "production" || !!process.env.VERCEL;

  const configuredUrl = getConfiguredSiteUrl(isProduction);

  // In production, prefer trusted server-configured site URLs over mutable request headers
  if (isProduction && configuredUrl) {
    return configuredUrl;
  }

  // Otherwise try reading validated request headers (for local dev or multi-preview dev)
  try {
    const headersList = await headers();
    const forwardedHost = sanitizeHost(headersList.get("x-forwarded-host"));
    const rawProto = (headersList.get("x-forwarded-proto") || "").split(",")[0]?.trim().toLowerCase();
    const forwardedProto = rawProto === "http" || rawProto === "https" ? rawProto : "https";

    if (forwardedHost) {
      return `${isLocalHost(forwardedHost) ? "http" : forwardedProto}://${forwardedHost}`.replace(/\/+$/, "");
    }

    const host = sanitizeHost(headersList.get("host"));
    if (host) {
      return `${isLocalHost(host) ? "http" : "https"}://${host}`.replace(/\/+$/, "");
    }

    const origin = headersList.get("origin");
    if (origin && /^https?:\/\/[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(origin)) {
      return origin.replace(/\/+$/, "");
    }
  } catch {
    // headers() throws if called outside a request context (e.g. static generation, background scripts)
  }

  return configuredUrl || "http://localhost:3000";
}
