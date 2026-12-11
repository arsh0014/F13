// src/api/webCreatorHandler.ts
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import dotenv from "dotenv";
import path from "path";
dotenv.config();
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
try {
  dotenv.config({ path: path.resolve(process.cwd(), "F13-Technology/.env.local") });
  dotenv.config({ path: path.resolve(process.cwd(), "F13-Technology/.env") });
} catch {
}
var FETCH_TIMEOUT_MS = 12e3;
function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
function isBlockedHostname(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host === "0.0.0.0" || host === "::1" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (a === 10 || a === 127 || a === 0 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168) {
      return true;
    }
  }
  if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) {
    return true;
  }
  return false;
}
function normalizeWebsiteUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    return parsed;
  } catch {
    return null;
  }
}
async function handleWebCreatorAssetApi(targetRawUrl, refererRawUrl, rangeHeader) {
  const parsed = normalizeWebsiteUrl(targetRawUrl);
  if (!parsed || isBlockedHostname(parsed.hostname)) {
    return jsonResponse({ error: "Invalid or disallowed asset URL." }, 400);
  }
  let referer = parsed.origin;
  if (refererRawUrl) {
    const parsedRef = normalizeWebsiteUrl(refererRawUrl);
    if (parsedRef && !isBlockedHostname(parsedRef.hostname)) {
      referer = parsedRef.toString();
    }
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Referer: referer,
      Accept: "image/*,video/*,audio/*,text/css,*/*;q=0.8"
    };
    if (rangeHeader) {
      headers["Range"] = rangeHeader;
    }
    const upstream = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers
    });
    clearTimeout(timeout);
    if (!upstream.ok && upstream.status !== 206) {
      return new Response("Asset unavailable", { status: upstream.status });
    }
    const contentType = (upstream.headers.get("content-type") || "application/octet-stream").toLowerCase();
    if (contentType.includes("text/html")) {
      return new Response("Invalid asset content type", { status: 400 });
    }
    const outHeaders = new Headers();
    outHeaders.set("Content-Type", contentType);
    outHeaders.set("Cache-Control", "public, max-age=3600");
    const acceptRanges = upstream.headers.get("accept-ranges");
    if (acceptRanges) outHeaders.set("Accept-Ranges", acceptRanges);
    const contentRange = upstream.headers.get("content-range");
    if (contentRange) outHeaders.set("Content-Range", contentRange);
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) outHeaders.set("Content-Length", contentLength);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: outHeaders
    });
  } catch {
    clearTimeout(timeout);
    return new Response("Failed to fetch asset", { status: 502 });
  }
}

// src/api/vercelWebCreatorAsset.ts
var maxDuration = 30;
async function handler(req, res) {
  if (req.method !== "GET") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET");
    res.end("Method not allowed");
    return;
  }
  try {
    const reqUrl = new URL(req.url || "/", "http://localhost");
    const targetUrl = reqUrl.searchParams.get("url") || "";
    const refUrl = reqUrl.searchParams.get("ref") || void 0;
    const rangeHeader = typeof req.headers?.range === "string" ? req.headers.range : void 0;
    const webResponse = await handleWebCreatorAssetApi(targetUrl, refUrl, rangeHeader);
    res.statusCode = webResponse.status;
    webResponse.headers.forEach((val, key) => {
      res.setHeader(key, val);
    });
    if (webResponse.body) {
      const reader = webResponse.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          res.end();
          break;
        }
        res.write(value);
      }
    } else {
      res.end();
    }
  } catch (err) {
    console.error("[Vercel /api/web-creator-asset error]:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
    }
    res.end("Asset proxy error");
  }
}
export {
  handler as default,
  maxDuration
};
