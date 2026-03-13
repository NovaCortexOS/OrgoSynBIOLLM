import { tryResolveNode } from "./lib/nodeResolver";

const LIBRARY_TOKEN = process.env.NOVA_LIBRARY_TOKEN;
const STATIC_LIBRARY_URL = process.env.NOVA_LIBRARY_URL;

if (!LIBRARY_TOKEN) {
  console.warn("[LIBRARY] NOVA_LIBRARY_TOKEN is not set. Access gate cannot be used.");
}

async function getLibraryUrl(): Promise<string | null> {
  const resolved = await tryResolveNode("NovaLibrary");
  if (resolved?.baseUrl) return resolved.baseUrl;
  
  if (STATIC_LIBRARY_URL) {
    console.warn("[LIBRARY] DSMetaN resolution failed, using static URL fallback");
    return STATIC_LIBRARY_URL;
  }
  
  return null;
}

async function callLibrary(
  path: string,
  init: RequestInit = {}
): Promise<any> {
  const libraryUrl = await getLibraryUrl();
  
  if (!libraryUrl || !LIBRARY_TOKEN) {
    return {
      ok: false,
      error: "LIBRARY_NOT_CONFIGURED",
      message: "NovaLibrary URL or token not configured.",
    };
  }

  const url = `${libraryUrl}${path}`;

  const headers: Record<string, string> = {
    "X-Nova-Token": LIBRARY_TOKEN,
    "Accept": "application/json",
  };

  if (init.headers) {
    Object.assign(headers, init.headers as Record<string, string>);
  }

  try {
    const res = await fetch(url, {
      ...init,
      headers,
    });

    if (!res.ok) {
      const text = await res.text();
      console.error(`[LIBRARY] ${res.status} ${res.statusText}: ${text}`);
      return {
        ok: false,
        status: res.status,
        error: "LIBRARY_HTTP_ERROR",
        message: text || res.statusText,
      };
    }

    const data = await res.json();
    return {
      ok: true,
      data,
    };
  } catch (err) {
    console.error("[LIBRARY] Fetch error:", err);
    return {
      ok: false,
      error: "LIBRARY_FETCH_ERROR",
      message: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function getLibraryBriefing() {
  return callLibrary("/api/library/briefing");
}

export async function searchLibrary(query: string) {
  const q = encodeURIComponent(query);
  return callLibrary(`/api/library/search?q=${q}`);
}

export async function getLibraryMarketCategory() {
  return callLibrary("/api/library/category/MARKET");
}

export async function getLibraryCalendar() {
  return callLibrary("/api/library/calendar");
}

export async function getLibraryHealth() {
  return callLibrary("/api/security/status");
}
