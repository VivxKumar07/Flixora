// Clean-room Cinejoy / "Wing" video source for Flixora.
//
// What we verified about cinejoy.pk's video backend (see investigation notes):
//   - Metadata + quality come from TMDB plus a small "Wing" service.
//   - GET  https://api2.wing.st/info?type=<movie|tv>&tmdb=<id>[&season&episode]
//         -> { tmdb_id, mbp_id, imdb_id, type, title, year,
//              quality_tag, quality_tag_new, ... }
//         quality_tag / quality_tag_new advertise 4K, e.g. "4k, 4k_hdr, blu-ray, dolby".
//   - GET  https://api2.wing.st/servers
//         -> { servers: [ { name, status, language, description, "4k": boolean } ] }
//         Live servers: Light (4k), Nebula, Sirius (4k), Polaris.
//   - Final playback is HLS on https://lightspeed.st/hls/<uuid>/1/master.m3u8
//     (with 2160p renditions on 4K servers), subtitles on subs2.wing.st.
//
// The exact playable master.m3u8 URL on cinejoy.pk is produced inside an
// obfuscated WebAssembly module (https://api2.wing.st/crush.wasm, export
// `seal_request`) plus an encrypted POST https://api2.wing.st/g. That wire
// protocol is not re-implemented here (we rebuild behaviour, never copy the
// original's obfuscated code), so `resolveCinejoyStream` performs a best-effort
// call and returns null when it cannot obtain a verified playable URL. Callers
// must treat a null result as "this source produced nothing" and fall back.

export const CINEJOY_WING_BASE = (
  process.env.CINEJOY_WING_BASE || "https://api2.wing.st"
).replace(/\/+$/, "");

export type CinejoyType = "movie" | "tv";

export interface CinejoyInfo {
  tmdb_id: number | string;
  mbp_id?: number | string;
  imdb_id?: string;
  type: CinejoyType | string;
  title?: string;
  year?: number;
  quality_tag?: string;
  quality_tag_new?: string;
  imdb_rating?: string;
  content_rating?: string;
  runtime?: number;
  // advertised 4K from quality tags
  is4k: boolean;
  raw: Record<string, unknown>;
}

export interface CinejoyServer {
  name: string;
  status?: string;
  language?: string;
  description?: string;
  is4k: boolean;
}

const FOUR_K_PATTERN = /\b4k\b|2160|4k_hdr|uhd/i;

function withTimeout(ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

/** GET /info and normalise, deriving 4K from quality tags. */
export async function getCinejoyInfo(
  type: CinejoyType,
  tmdb: number | string,
  season?: number,
  episode?: number,
  timeoutMs = 8000
): Promise<CinejoyInfo | null> {
  const params = new URLSearchParams({ type, tmdb: String(tmdb) });
  // cinejoy uses `movie` / `tv`; map our `tv` straight through.
  if (type === "tv") {
    if (season != null) params.set("season", String(season));
    if (episode != null) params.set("episode", String(episode));
  }
  const t = withTimeout(timeoutMs);
  try {
    const res = await fetch(`${CINEJOY_WING_BASE}/info?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: t.signal,
    });
    if (!res.ok) return null;
    const raw = (await res.json()) as Record<string, unknown>;
    const quality = [raw.quality_tag, raw.quality_tag_new].filter(Boolean).join(",");
    return {
      tmdb_id: (raw.tmdb_id as number | string) ?? tmdb,
      mbp_id: raw.mbp_id as number | string | undefined,
      imdb_id: raw.imdb_id as string | undefined,
      type: (raw.type as string) ?? type,
      title: raw.title as string | undefined,
      year: raw.year as number | undefined,
      quality_tag: raw.quality_tag as string | undefined,
      quality_tag_new: raw.quality_tag_new as string | undefined,
      imdb_rating: raw.imdb_rating as string | undefined,
      content_rating: raw.content_rating as string | undefined,
      runtime: raw.runtime as number | undefined,
      is4k: FOUR_K_PATTERN.test(quality),
      raw,
    };
  } catch {
    return null;
  } finally {
    t.done();
  }
}

/** GET /servers -> normalised list; `is4k` reflects the server's `4k` flag. */
export async function getCinejoyServers(timeoutMs = 8000): Promise<CinejoyServer[]> {
  const t = withTimeout(timeoutMs);
  try {
    const res = await fetch(`${CINEJOY_WING_BASE}/servers`, {
      headers: { Accept: "application/json" },
      signal: t.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { servers?: Array<Record<string, unknown>> };
    const list = Array.isArray(data.servers) ? data.servers : [];
    return list.map((s) => ({
      name: String(s.name ?? ""),
      status: s.status as string | undefined,
      language: s.language as string | undefined,
      description: s.description as string | undefined,
      is4k: s["4k"] === true,
    }));
  } catch {
    return [];
  } finally {
    t.done();
  }
}

export interface CinejoyStream {
  url: string;
  type: "hls" | "mp4";
  quality?: string;
  server?: string;
  is4k?: boolean;
  headers?: Record<string, string>;
}

/**
 * Best-effort stream resolution.
 *
 * On cinejoy.pk this step runs in obfuscated WASM (`crush.wasm#seal_request`)
 * and an encrypted `POST /g`, returning an HLS master on lightspeed.st. We do
 * NOT reimplement that obfuscated wire protocol. This returns `null` unless a
 * caller supplies an already-resolved playable URL via `resolvedUrl`.
 */
export async function resolveCinejoyStream(args: {
  type: CinejoyType;
  tmdb: number | string;
  season?: number;
  episode?: number;
  server?: string;
  resolvedUrl?: string | null;
}): Promise<CinejoyStream | null> {
  // If a caller (or a future clean-room reimplementation) already has a
  // verified playable URL, surface it in Flixora's normal shape.
  if (args.resolvedUrl) {
    const isHls = /\.m3u8(\?|$)/i.test(args.resolvedUrl);
    const is4k = FOUR_K_PATTERN.test(args.resolvedUrl) || /2160p/i.test(args.resolvedUrl);
    return {
      url: args.resolvedUrl,
      type: isHls ? "hls" : "mp4",
      quality: is4k ? "4K" : "Auto",
      server: args.server,
      is4k,
    };
  }
  return null;
}
