import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import path from "path";
import { Readable } from "stream";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { getCinejoyInfo, getCinejoyServers, resolveCinejoyStream, type CinejoyType } from "./lib/cinejoy";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === "production";

  const configuredOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const allowedOrigins = new Set<string>([
    "https://flixora.antideploy.app",
    ...configuredOrigins,
    ...(isProd
      ? []
      : [
          "http://localhost:3000",
          "http://127.0.0.1:3000",
          "http://localhost:5173",
          "http://127.0.0.1:5173",
        ]),
  ]);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: "10mb" }));

  // Security headers via helmet (including CSP & HSTS)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "https:"],
          styleSrc: ["'self'", "'unsafe-inline'", "https:"],
          imgSrc: ["'self'", "data:", "blob:", "https:"],
          mediaSrc: ["'self'", "data:", "blob:", "https:"],
          connectSrc: isProd
            ? ["'self'", "https:", "wss:"]
            : ["'self'", "https:", "wss:", "ws:"],
          fontSrc: ["'self'", "data:", "https:"],
          frameSrc: ["'self'", "https:"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'self'"],
          upgradeInsecureRequests: isProd ? [] : null,
        },
      },
      strictTransportSecurity: {
        maxAge: 31536000,
        includeSubDomains: true,
      },
      xFrameOptions: { action: "sameorigin" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
      crossOriginEmbedderPolicy: false,
    })
  );

  const OPEN_SUBTITLES_KEY = process.env.OPENSUBTITLES_API_KEY;
  const OS_API_BASE = "https://api.opensubtitles.com/api/v1";
  const OS_USER_AGENT = "Flixora/1.0 (OpenSubtitles REST API client)";
  const OS_LANGUAGE_CODES: Record<string, string> = {
    english: "en",
    en: "en",
    spanish: "es",
    es: "es",
    french: "fr",
    fr: "fr",
    german: "de",
    de: "de",
    hindi: "hi",
    hi: "hi",
    arabic: "ar",
    ar: "ar",
    all: "all",
  };

  let osToken: string | null = null;
  let osTokenExpiresAt = 0;
  let osTokenPromise: Promise<string | null> | null = null;

  const osHeaders = (token?: string | null): Record<string, string> => {
    const headers: Record<string, string> = {
      "Api-Key": OPEN_SUBTITLES_KEY || "",
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": OS_USER_AGENT,
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  };

  const getOpenSubtitlesToken = async () => {
    if (osToken && Date.now() < osTokenExpiresAt) return osToken;
    const username = process.env.OPENSUBTITLES_USERNAME || process.env.OPENSUBTITLES_USER || "";
    const password = process.env.OPENSUBTITLES_PASSWORD || "";
    if (!OPEN_SUBTITLES_KEY || !username || !password) return null;

    if (!osTokenPromise) {
      osTokenPromise = fetch(`${OS_API_BASE}/login`, {
        method: "POST",
        headers: osHeaders(),
        body: JSON.stringify({ username, password }),
      })
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data?.message || data?.error || `OpenSubtitles login failed (${res.status})`);
          }
          osToken = typeof data?.token === "string" ? data.token : null;
          osTokenExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
          return osToken;
        })
        .catch(() => null)
        .finally(() => {
          osTokenPromise = null;
        });
    }
    return osTokenPromise;
  };

  const normalizeSubtitleToVtt = (input: string) => {
    const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
    if (!text) return "";
    if (/^WEBVTT/i.test(text)) return `${text}\n`;

    const blocks = text.split(/\n{2,}/);
    const cues: string[] = [];
    for (const rawBlock of blocks) {
      const lines = rawBlock.split("\n").filter((line) => line.trim().length > 0);
      const timingIndex = lines.findIndex((line) => line.includes("-->"));
      if (timingIndex === -1) continue;
      const timing = lines[timingIndex].replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
      const payload = lines.slice(timingIndex + 1).join("\n");
      cues.push(`${timing}\n${payload}`.trim());
    }
    return cues.length > 0 ? `WEBVTT\n\n${cues.join("\n\n")}\n` : "";
  };

  const introDbCache = new Map<string, { value: any; expiresAt: number }>();
  const streamSseCache = new Map<string, { sources: any[]; subtitles: any[]; expiresAt: number }>();

  const asFiniteMs = (value: any) => {
    if (value === null || value === undefined || value === "") return null;
    const num = Number(value);
    return Number.isFinite(num) ? Math.round(num) : null;
  };

  const normalizeIntroSegment = (value: any) => {
    if (!value || typeof value !== "object") return null;
    let start = asFiniteMs(value.start_ms ?? value.startMs ?? value.start ?? value.startTime);
    const end = asFiniteMs(value.end_ms ?? value.endMs ?? value.end ?? value.endTime);
    if (start === null && end === null) return null;
    if (start === null) start = 0;
    if (start < 0) return null;
    if (end !== null && (end < 0 || end <= start)) return null;
    return { start_ms: start, end_ms: end };
  };

  const normalizeIntroPayload = (payload: any) => {
    const candidate = Array.isArray(payload) ? payload[0] : payload;
    const source = candidate?.data || candidate?.media || candidate || {};
    let segments = source.segments || source;
    if (
      !["intro", "recap", "credits", "preview"].some((key) => segments?.[key] !== undefined) &&
      (source.start_ms !== undefined || source.end_ms !== undefined)
    ) {
      segments = { intro: [source] };
    }
    const normalized: Record<string, any> = {
      type: source.type || payload?.type || null,
      tmdb_id: source.tmdb_id ?? source.tmdbId ?? payload?.tmdb_id ?? null,
      tvdb_id: source.tvdb_id ?? source.tvdbId ?? null,
      imdb_id: source.imdb_id ?? source.imdbId ?? null,
      season: source.season ?? payload?.season ?? null,
      episode: source.episode ?? payload?.episode ?? null,
    };
    for (const key of ["intro", "recap", "credits", "preview"]) {
      const raw = Array.isArray(segments?.[key]) ? segments[key] : segments?.[key] ? [segments[key]] : [];
      normalized[key] = raw.map(normalizeIntroSegment).filter(Boolean);
    }
    return normalized;
  };

  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  const TMDB_READ_TOKEN = process.env.TMDB_READ_ACCESS_TOKEN;
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

  // Initialize Vyla SDK lazily (supports both ESM tsx and CJS production bundle).
  // A per-token cache lets each viewer use their own FebBox UI token without
  // leaking it into the shared default SDK instance.
  const sdkByToken = new Map<string, Promise<any>>();
  const getVylaSdk = (token?: string) => {
    const key = token || 'default';
    if (!sdkByToken.has(key)) {
      sdkByToken.set(
        key,
        import("@vyla-entertainment/sdk").then(
          ({ default: VylaSDK }) =>
            new VylaSDK({
              tmdbApiKey: TMDB_API_KEY || undefined,
              febboxUiToken: token || process.env.FEBBOX_UI_TOKEN || undefined,
            })
        )
      );
    }
    return sdkByToken.get(key)!;
  };

  const getRequestSdk = (req: any) => {
    const headerToken = req.headers?.['x-febbox-token'];
    const token = String(req.query?.febboxToken || (Array.isArray(headerToken) ? headerToken[0] : headerToken) || '').trim();
    return getVylaSdk(token || undefined);
  };

  const isPrivateHost = (hostname: string) => {
    const h = hostname.toLowerCase();
    return (
      h === "localhost" ||
      h === "::1" ||
      /^127\./.test(h) ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^169\.254\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
    );
  };

  const buildProxyUrl = (targetUrl: string, headers?: Record<string, string>) => {
    const params = new URLSearchParams({ url: targetUrl });
    if (headers && Object.keys(headers).length > 0) {
      params.set("headers", JSON.stringify(headers));
    }
    return `/api/stream/proxy?${params.toString()}`;
  };

  // Embed URL List — returns all ad-free embed providers for a given TMDB id
  app.get("/api/embeds", async (req, res) => {
    try {
      const { id, season, episode } = req.query;
      if (!id) return res.status(400).json({ error: "Missing id" });
      const sdk = await getRequestSdk(req);
      const isTv = !!(season && episode);
      const embeds = sdk.getEmbeds({ ads: false });
      const result = embeds.map((cfg: any) => {
        const url = sdk.getEmbedUrl(cfg.key, String(id), isTv ? Number(season) : null, isTv ? Number(episode) : null);
        if (!url) return null;
        return { key: cfg.key, label: cfg.label, url };
      }).filter(Boolean);
      res.json(result);
    } catch (err) {
      console.error("Embeds endpoint error:", err);
      res.status(500).json([]);
    }
  });

  // Universal HLS / Media Reverse Proxy for Vyla streams & subtitles
  app.get("/api/stream/proxy", async (req, res) => {
    try {
      const rawUrl = String(req.query.url || "");
      if (!rawUrl) return res.status(400).json({ error: "Missing url" });

      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return res.status(400).json({ error: "Invalid url" });
      }
      if (!["http:", "https:"].includes(parsed.protocol) || isPrivateHost(parsed.hostname)) {
        return res.status(403).json({ error: "Forbidden target" });
      }

      const forwardHeaders: Record<string, string> = {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      };
      if (req.query.headers) {
        try {
          const custom = JSON.parse(String(req.query.headers));
          for (const [k, v] of Object.entries(custom)) {
            if (typeof v === "string") forwardHeaders[k] = v;
          }
        } catch {}
      }
      if (req.headers.range) {
        forwardHeaders["Range"] = req.headers.range;
      }

      const upstream = await fetch(rawUrl, { headers: forwardHeaders });
      if (!upstream.ok && upstream.status !== 206) {
        return res.status(upstream.status).send("Upstream error");
      }

      const contentType = upstream.headers.get("content-type") || "";

      // Rewrite HLS playlists so keys and segments also go through the proxy
      if (
        contentType.includes("mpegurl") ||
        parsed.pathname.toLowerCase().endsWith(".m3u8")
      ) {
        const text = await upstream.text();
        const encodedHeaders = req.query.headers ? String(req.query.headers) : undefined;
        let parsedHeaders: Record<string, string> | undefined;
        if (encodedHeaders) {
          try {
            parsedHeaders = JSON.parse(encodedHeaders);
          } catch {}
        }

        const rewritten = text
          .split("\n")
          .map((line) => {
            const trimmed = line.trim();
            if (!trimmed) return line;
            if (trimmed.startsWith("#")) {
              return line.replace(/URI="([^"]+)"/g, (_m, uri) => {
                const abs = new URL(uri, rawUrl).toString();
                return `URI="${buildProxyUrl(abs, parsedHeaders)}"`;
              });
            }
            const abs = new URL(trimmed, rawUrl).toString();
            return buildProxyUrl(abs, parsedHeaders);
          })
          .join("\n");

        res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
        return res.status(200).send(rewritten);
      }

      const mightBeFakeImageTs =
        !contentType.startsWith("image/") &&
        (parsed.pathname.toLowerCase().endsWith(".ts") || contentType.includes("mp2t"));

      if (mightBeFakeImageTs) {
        const buf = Buffer.from(await upstream.arrayBuffer());
        const isFakeImageSegment =
          buf.length > 120 &&
          (buf[0] === 0x89 || buf[0] === 0xff || buf[0] === 0x00);

        const finalBuf = isFakeImageSegment ? buf.subarray(120) : buf;

        res.status(upstream.status);
        if (isFakeImageSegment) {
          res.setHeader("Content-Type", "video/MP2T");
        } else if (contentType) {
          res.setHeader("Content-Type", contentType);
        }
        const contentRange = upstream.headers.get("content-range");
        if (contentRange) res.setHeader("Content-Range", contentRange);
        const acceptRanges = upstream.headers.get("accept-ranges");
        if (acceptRanges) res.setHeader("Accept-Ranges", acceptRanges);
        res.setHeader("Content-Length", String(finalBuf.length));

        return res.send(finalBuf);
      }

      // Stream MP4/WebM/other media directly without buffering the entire file in RAM
      res.status(upstream.status);
      if (contentType) res.setHeader("Content-Type", contentType);
      const contentLength = upstream.headers.get("content-length");
      if (contentLength) res.setHeader("Content-Length", contentLength);
      const contentRange = upstream.headers.get("content-range");
      if (contentRange) res.setHeader("Content-Range", contentRange);
      const acceptRanges = upstream.headers.get("accept-ranges");
      if (acceptRanges) res.setHeader("Accept-Ranges", acceptRanges);

      if (!upstream.body) {
        return res.end();
      }
      const nodeStream = Readable.fromWeb(upstream.body as any);
      res.on("close", () => {
        nodeStream.destroy();
      });
      return nodeStream.pipe(res);
    } catch (err) {
      console.error("Stream proxy error:", err);
      return res.status(502).json({ error: "Stream proxy failed" });
    }
  });

  // Progressive SSE Stream Discovery (Movie & TV)
  const handleStreamSse = async (req: express.Request, res: express.Response, isTv: boolean) => {
    const id = String(req.query.id || "").trim();
    const season = isTv ? Number(req.query.season) : null;
    const episode = isTv ? Number(req.query.episode) : null;

    if (!id) return res.status(400).json({ error: "missing id" });
    if (isTv && (!season || !episode)) {
      return res.status(400).json({ error: "missing season or episode" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    res.write(": connected\n\n");

    let closed = false;
    req.on("close", () => {
      closed = true;
    });

    const sendEvent = (payload: any) => {
      if (!closed) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const customToken = String(req.query?.febboxToken || req.headers?.['x-febbox-token'] || '').trim();
    const cacheKey = `${isTv ? "tv" : "movie"}:${id}:${season ?? ""}:${episode ?? ""}`;
    if (!customToken) {
      const cached = streamSseCache.get(cacheKey);
      if (cached && Date.now() < cached.expiresAt && cached.sources.length > 0) {
        sendEvent({ type: "meta", meta: { tmdb_id: Number(id) || id }, subtitles: cached.subtitles });
        for (const src of cached.sources) {
          sendEvent({ type: "source", source: src });
        }
        sendEvent({ type: "done", total: cached.sources.length });
        if (!closed) res.end();
        return;
      }
    }

    try {
      const sdk = await getRequestSdk(req);
      let cachedSubtitles: any[] = [];
      const collectedSources: any[] = [];

      // Send subtitles immediately if available
      sdk
        .getSubtitles(id, season, episode)
        .then((subs: any[]) => {
          const formatted = (Array.isArray(subs) ? subs : []).map((s) => ({
            ...s,
            file: s.file ? buildProxyUrl(s.file) : s.file,
          }));
          cachedSubtitles = formatted;
          sendEvent({ type: "meta", meta: { tmdb_id: Number(id) || id }, subtitles: formatted });
        })
        .catch(() => {
          sendEvent({ type: "meta", meta: { tmdb_id: Number(id) || id }, subtitles: [] });
        });

      const activeSources = sdk.getSources(true);
      let total = 0;

      // Run Cinejoy alongside Vyla scrapers so fast direct HLS streams arrive immediately.
      const cinejoyPromise = (async () => {
        try {
          const type: CinejoyType = isTv ? "tv" : "movie";
          const [cjInfo, cjStream] = await Promise.all([
            getCinejoyInfo(type, id, season ?? undefined, episode ?? undefined),
            resolveCinejoyStream({ type, tmdb: id, season: season ?? undefined, episode: episode ?? undefined }),
          ]);
          if (!closed && cjStream?.url) {
            const finalUrl = buildProxyUrl(cjStream.url, cjStream.headers);
            const src = {
              source: "cinejoy",
              label: "Cinejoy",
              url: finalUrl,
              server: cjStream.server || "cinejoy",
              quality: cjStream.quality || (cjInfo?.is4k ? "4K" : "Auto"),
              type: cjStream.type || "hls",
            };
            total += 1;
            collectedSources.push(src);
            sendEvent({ type: "source", source: src });
          }
        } catch {
          // Cinejoy source failure is non-fatal
        }
      })();

      await Promise.allSettled([
        cinejoyPromise,
        ...activeSources.map(async (cfg: any) => {
          if (closed) return;
          const timeoutMs = Math.min(cfg.timeout || 12000, 15000);
          try {
            const result = await Promise.race([
              sdk.getStream(cfg.key, id, season, episode),
              new Promise((_, reject) =>
                setTimeout(() => reject(new Error("timeout")), timeoutMs)
              ),
            ]);
            if (closed || !result) return;
            const list = Array.isArray((result as any).allUrls)
              ? (result as any).allUrls
              : [result];

            for (const item of list) {
              if (!item || !item.url) continue;
              const useProxy = !cfg.skipProxy && !item.skipProxy;
              const finalUrl = useProxy ? buildProxyUrl(item.url, item.headers) : item.url;
              const src = {
                source: cfg.key,
                label: cfg.label,
                url: finalUrl,
                server: item.server || cfg.key,
                quality: item.quality || "Auto",
                type: item.type || "hls",
              };
              total += 1;
              collectedSources.push(src);
              sendEvent({ type: "source", source: src });
            }
          } catch {
            // Individual provider failure/timeout is expected
          }
        }),
      ]);

      if (!customToken && collectedSources.length > 0) {
        streamSseCache.set(cacheKey, {
          sources: collectedSources,
          subtitles: cachedSubtitles,
          expiresAt: Date.now() + 5 * 60 * 1000,
        });
      }

      sendEvent({ type: "done", total });
      if (!closed) res.end();
    } catch (err) {
      console.error("Vyla SSE error:", err);
      sendEvent({ type: "done", total: 0 });
      if (!closed) res.end();
    }
  };

  app.get("/api/stream/movie", (req, res) => handleStreamSse(req, res, false));
  app.get("/api/stream/tv", (req, res) => handleStreamSse(req, res, true));

  // Cinejoy / "Wing" video source (clean-room; see lib/cinejoy.ts).
  // Exposes cinejoy's public metadata + 4K quality + server list, and surfaces
  // any already-resolved playable URL in Flixora's normal source shape.
  const cinejoyType = (tv: boolean): CinejoyType => (tv ? "tv" : "movie");

  app.get("/api/stream/cinejoy/info/movie/:id", async (req, res) => {
    const info = await getCinejoyInfo("movie", req.params.id);
    if (!info) return res.status(404).json({ error: "not_found" });
    res.json(info);
  });
  app.get("/api/stream/cinejoy/info/tv/:id", async (req, res) => {
    const info = await getCinejoyInfo(
      "tv",
      req.params.id,
      req.query.season ? Number(req.query.season) : undefined,
      req.query.episode ? Number(req.query.episode) : undefined
    );
    if (!info) return res.status(404).json({ error: "not_found" });
    res.json(info);
  });
  app.get("/api/stream/cinejoy/servers", async (_req, res) => {
    res.json({ servers: await getCinejoyServers() });
  });

  // Progressive cinejoy source, matching Flixora's SSE stream contract.
  const handleCinejoySse = async (req: express.Request, res: express.Response, isTv: boolean) => {
    const id = String(req.query.id || "").trim();
    const season = isTv ? Number(req.query.season) : undefined;
    const episode = isTv ? Number(req.query.episode) : undefined;
    const resolvedUrl = req.query.url ? String(req.query.url) : null;
    const server = req.query.server ? String(req.query.server) : undefined;
    if (!id) return res.status(400).json({ error: "missing id" });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    res.write(": connected\n\n");

    const sendEvent = (payload: any) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

    try {
      const type = cinejoyType(isTv);
      const [info, servers] = await Promise.all([
        getCinejoyInfo(type, id, season, episode),
        getCinejoyServers(),
      ]);

      sendEvent({
        type: "meta",
        meta: {
          tmdb_id: Number(id) || id,
          source: "cinejoy",
          quality_tag: info?.quality_tag ?? null,
          quality_tag_new: info?.quality_tag_new ?? null,
          is4k: info?.is4k ?? false,
          servers: servers.map((s) => ({ name: s.name, is4k: s.is4k, status: s.status })),
        },
        subtitles: [],
      });

      let total = 0;
      const stream = await resolveCinejoyStream({
        type,
        tmdb: id,
        season,
        episode,
        server,
        resolvedUrl,
      });
      if (stream?.url) {
        const useProxy = !/^https?:\/\//i.test(stream.url) ? false : true;
        const finalUrl = useProxy ? buildProxyUrl(stream.url, stream.headers) : stream.url;
        total += 1;
        sendEvent({
          type: "source",
          source: {
            source: "cinejoy",
            label: "Cinejoy",
            url: finalUrl,
            server: stream.server || server || "cinejoy",
            quality: stream.quality || (info?.is4k ? "4K" : "Auto"),
            type: stream.type || "hls",
          },
        });
      }

      sendEvent({ type: "done", total });
      res.end();
    } catch {
      sendEvent({ type: "done", total: 0 });
      res.end();
    }
  };

  app.get("/api/stream/cinejoy/movie", (req, res) => handleCinejoySse(req, res, false));
  app.get("/api/stream/cinejoy/tv", (req, res) => handleCinejoySse(req, res, true));

  app.get("/api/stream/subtitles/movie/:id", async (req, res) => {
    try {
      const sdk = await getRequestSdk(req);
      const subs = await sdk.getSubtitles(req.params.id);
      const formatted = (Array.isArray(subs) ? subs : []).map((s: any) => ({
        ...s,
        file: s.file ? buildProxyUrl(s.file) : s.file,
      }));
      res.json(formatted);
    } catch (err) {
      console.error("Subtitles error:", err);
      res.status(500).json([]);
    }
  });

  app.get("/api/stream/subtitles/tv/:id/:season/:episode", async (req, res) => {
    try {
      const sdk = await getRequestSdk(req);
      const subs = await sdk.getSubtitles(
        req.params.id,
        Number(req.params.season),
        Number(req.params.episode)
      );
      const formatted = (Array.isArray(subs) ? subs : []).map((s: any) => ({
        ...s,
        file: s.file ? buildProxyUrl(s.file) : s.file,
      }));
      res.json(formatted);
    } catch (err) {
      console.error("Subtitles error:", err);
      res.status(500).json([]);
    }
  });

  app.get("/api/stream/downloads/movie/:id", async (req, res) => {
    try {
      const sdk = await getRequestSdk(req);
      const downloads = await sdk.getDownloads(req.params.id);
      res.json(Array.isArray(downloads) ? downloads : []);
    } catch (err) {
      console.error("Downloads error:", err);
      res.status(500).json([]);
    }
  });

  app.get("/api/stream/downloads/tv/:id/:season/:episode", async (req, res) => {
    try {
      const sdk = await getRequestSdk(req);
      const downloads = await sdk.getDownloads(
        req.params.id,
        Number(req.params.season),
        Number(req.params.episode)
      );
      res.json(Array.isArray(downloads) ? downloads : []);
    } catch (err) {
      console.error("Downloads error:", err);
      res.status(500).json([]);
    }
  });

  // TMDB Server-side Proxy (keeps TMDB_API_KEY off the client)
  app.use("/api/tmdb", async (req, res) => {
    try {
      const tmdbPath = req.path.replace(/^\/+/, "");
      if (!tmdbPath || tmdbPath.includes("..")) {
        return res.status(400).json({ error: "Invalid TMDB endpoint" });
      }

      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(req.query)) {
        if (k !== "_refresh" && v !== undefined) {
          params.append(k, String(v));
        }
      }

      let targetUrl: string;
      const headers: Record<string, string> = { Accept: "application/json" };

      if (TMDB_READ_TOKEN) {
        targetUrl = `https://api.themoviedb.org/3/${tmdbPath}?${params.toString()}`;
        headers["Authorization"] = `Bearer ${TMDB_READ_TOKEN}`;
      } else if (TMDB_API_KEY) {
        params.set("api_key", TMDB_API_KEY);
        targetUrl = `https://api.themoviedb.org/3/${tmdbPath}?${params.toString()}`;
      } else {
        // Fallback to configured Cloudflare worker proxy if local key isn't set
        const fallbackBase = process.env.TMDB_PROXY_URL || "https://flixora.vivxkumar07.workers.dev";
        targetUrl = `${fallbackBase.replace(/\/+$/, "")}/${tmdbPath}?${params.toString()}`;
      }

      const tmdbRes = await fetch(targetUrl, { headers });
      if (!tmdbRes.ok) {
        return res.status(tmdbRes.status).json({ error: "TMDB upstream error" });
      }
      const data = await tmdbRes.json();
      res.json(data);
    } catch (err) {
      console.error("TMDB proxy error:", err);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  // Server-side Voice Transcription Proxy (keeps GEMINI_API_KEY off the client)
  app.post("/api/transcribe", async (req, res) => {
    try {
      if (!GEMINI_API_KEY) {
        return res.status(503).json({ error: "Voice transcription is not configured" });
      }
      const { audioBase64, mimeType } = req.body || {};
      if (!audioBase64 || typeof audioBase64 !== "string") {
        return res.status(400).json({ error: "Missing audio payload" });
      }
      const genAI = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
      const result = await genAI.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            parts: [
              {
                text: "Transcribe the following audio exactly as spoken. Return ONLY the transcribed text, nothing else. If no speech is detected, return an empty string.",
              },
              {
                inlineData: {
                  mimeType: typeof mimeType === "string" ? mimeType : "audio/wav",
                  data: audioBase64,
                },
              },
            ],
          },
        ],
      });
      res.json({ transcript: result.text?.trim() || "" });
    } catch (err) {
      console.error("Transcription error:", err);
      res.status(500).json({ error: "Transcription failed" });
    }
  });

  // Search OpenSubtitles Endpoint
  app.get("/api/subtitles/search", async (req, res) => {
    try {
      if (!OPEN_SUBTITLES_KEY) {
        return res.status(503).json({ error: "OpenSubtitles is not configured. Add OPENSUBTITLES_API_KEY to the server environment." });
      }

      const { imdb_id, tmdb_id, query, season_number, episode_number } = req.query;
      const searchParams = new URLSearchParams();

      const requestedLanguages = String(req.query.languages || req.query.language || "")
        .split(",")
        .map((code) => code.trim().toLowerCase())
        .filter(Boolean)
        .map((code) => OS_LANGUAGE_CODES[code] || code);
      searchParams.append("languages", requestedLanguages.length > 0 ? requestedLanguages.join(",") : "en");

      const hasEpisode = season_number !== undefined && episode_number !== undefined && season_number !== "" && episode_number !== "";
      let idSource = "";

      if (imdb_id) {
        const idStr = String(imdb_id).replace(/^tt/, "");
        searchParams.append(hasEpisode ? "parent_imdb_id" : "imdb_id", idStr);
        idSource = "imdb";
      } else if (tmdb_id) {
        searchParams.append(hasEpisode ? "parent_tmdb_id" : "tmdb_id", String(tmdb_id));
        idSource = "tmdb";
      } else if (query) {
        searchParams.append("query", String(query));
      } else {
        return res.status(400).json({ error: "Missing imdb_id, tmdb_id, or query parameter" });
      }

      if (hasEpisode) {
        searchParams.append("type", "episode");
        searchParams.append("season_number", String(season_number));
        searchParams.append("episode_number", String(episode_number));
      } else if (!query || idSource) {
        searchParams.append("type", "movie");
      }

      const osRes = await fetch(`${OS_API_BASE}/subtitles?${searchParams.toString()}`, {
        method: "GET",
        headers: osHeaders(),
      });

      if (!osRes.ok) {
        const text = await osRes.text();
        let message = "Failed to fetch from OpenSubtitles API";
        try {
          const parsed = JSON.parse(text);
          message = parsed?.message || parsed?.error || message;
        } catch {}
        return res.status(osRes.status).json({ error: message });
      }

      const data = await osRes.json();
      return res.json(data);
    } catch (err) {
      console.error("OpenSubtitles search error:", err);
      return res.status(500).json({ error: "OpenSubtitles search failed" });
    }
  });

  // Get OpenSubtitles Download Link (JWT login is cached per server process)
  app.post("/api/subtitles/download", async (req, res) => {
    try {
      if (!OPEN_SUBTITLES_KEY) {
        return res.status(503).json({ error: "OpenSubtitles is not configured. Add OPENSUBTITLES_API_KEY to the server environment." });
      }
      const osUsername = process.env.OPENSUBTITLES_USERNAME || process.env.OPENSUBTITLES_USER || "";
      if (!osUsername || !process.env.OPENSUBTITLES_PASSWORD) {
        return res.status(503).json({ error: "OpenSubtitles downloads require OPENSUBTITLES_USERNAME and OPENSUBTITLES_PASSWORD in the server environment." });
      }

      const rawFileId = req.body?.file_id;
      const fileId = Number(rawFileId);
      if (!rawFileId || !Number.isFinite(fileId)) {
        return res.status(400).json({ error: "Missing or invalid file_id" });
      }

      const token = await getOpenSubtitlesToken();
      const osRes = await fetch(`${OS_API_BASE}/download`, {
        method: "POST",
        headers: osHeaders(token),
        body: JSON.stringify({ file_id: fileId }),
      });

      if (!osRes.ok) {
        const text = await osRes.text();
        let message = "Failed to download from OpenSubtitles API";
        try {
          const parsed = JSON.parse(text);
          message = parsed?.message || parsed?.error || message;
        } catch {}
        return res.status(osRes.status).json({ error: message });
      }

      const data = await osRes.json();
      let vttContent = "";
      if (data?.link) {
        try {
          const subRes = await fetch(data.link, { headers: { "User-Agent": OS_USER_AGENT } });
          if (subRes.ok) {
            vttContent = normalizeSubtitleToVtt(await subRes.text());
          }
        } catch {
          // A missing inline payload is non-fatal; the download link is still returned.
        }
      }

      return res.json({ ...data, vtt_content: vttContent });
    } catch (err) {
      console.error("OpenSubtitles download error:", err);
      return res.status(500).json({ error: "OpenSubtitles download failed" });
    }
  });

  // TheIntroDB v4 Proxy Endpoint — normalizes shapes and degrades silently.
  app.get("/api/introdb", async (req, res) => {
    const empty = { intro: [], recap: [], credits: [], preview: [] };
    try {
      const { tmdb_id, duration_ms } = req.query;
      if (!tmdb_id) return res.json(empty);

      const season = req.query.season !== undefined ? String(req.query.season) : "";
      const episode = req.query.episode !== undefined ? String(req.query.episode) : "";
      const wantsMovie = String(req.query.type || "").toLowerCase() === "movie";
      const isTv = !wantsMovie && !!season && !!episode;

      const searchParams = new URLSearchParams();
      searchParams.append("tmdb_id", String(tmdb_id));
      if (duration_ms) searchParams.append("duration_ms", String(duration_ms));
      if (isTv) {
        searchParams.append("season", season);
        searchParams.append("episode", episode);
      }

      if (wantsMovie && (season || episode)) {
        // Movies must not carry season/episode — v4 rejects that combination.
      }

      const url = `https://api.theintrodb.org/v4/media?${searchParams.toString()}`;
      const cached = introDbCache.get(url);
      if (cached && Date.now() < cached.expiresAt) {
        return res.json(cached.value);
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const introDbRes = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: "application/json", "User-Agent": OS_USER_AGENT },
        });
        if (!introDbRes.ok) return res.json(empty);
        const normalized = normalizeIntroPayload(await introDbRes.json());
        introDbCache.set(url, { value: normalized, expiresAt: Date.now() + 10 * 60 * 1000 });
        return res.json(normalized);
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      // IntroDB is optional metadata; never surface transport errors to playback.
      return res.json(empty);
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(
      "/assets",
      express.static(path.join(distPath, "assets"), {
        maxAge: "1y",
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith("index.html")) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          }
        },
      })
    );
    app.use((req, res) => {
      if (req.path.startsWith("/assets/") || /\.[a-z0-9]+$/i.test(req.path)) {
        return res.status(404).end();
      }
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    getVylaSdk().catch((err) => console.error("Vyla SDK pre-warm failed:", err));
  });
}

startServer();
