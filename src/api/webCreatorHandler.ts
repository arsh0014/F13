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
} catch {}

export type WebCreatorInputMode = "url" | "prompt" | "html";

const MAX_HTML_BYTES = 2_500_000;
const FETCH_TIMEOUT_MS = 12_000;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return true;
  }

  // Block private / loopback / link-local IPv4 ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  // Block IPv6 ULA / link-local
  if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) {
    return true;
  }

  return false;
}

export function normalizeWebsiteUrl(raw: string): URL | null {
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

function decodeBasicHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function extractHtmlTitle(html: string, fallback: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return fallback;
  const cleaned = decodeBasicHtmlEntities(match[1].replace(/\s+/g, " ").trim());
  return cleaned.slice(0, 80) || fallback;
}

function stripUnsafeFrameTags(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    .replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, "")
    .replace(/<meta[^>]+http-equiv=["']?X-Frame-Options["']?[^>]*>/gi, "")
    .replace(
      /<style[^>]*>\s*(?:html|body)\s*\{\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0)\s*;?\s*\}\s*<\/style>/gi,
      ""
    );
}

function isAntiBotChallengePage(res: Response, rawHtml: string): boolean {
  const wafAction = (res.headers.get("x-amzn-waf-action") || "").toLowerCase();
  const cfMitigated = (res.headers.get("cf-mitigated") || "").toLowerCase();
  if (wafAction === "challenge" || wafAction === "captcha" || cfMitigated === "challenge") {
    return true;
  }

  const lower = rawHtml.toLowerCase();
  const hasChallengePhrase =
    lower.includes("verify that you're not a robot") ||
    lower.includes("verify you are human") ||
    lower.includes("enable javascript and cookies to continue") ||
    lower.includes("checking your browser before accessing") ||
    lower.includes("cf-browser-verification") ||
    lower.includes("/cdn-cgi/challenge-platform") ||
    lower.includes("aws-waf-captcha") ||
    lower.includes("g-recaptcha");

  if (!hasChallengePhrase) return false;

  // Confirm it's actually a challenge gate rather than a large content page mentioning those words
  const visibleText = rawHtml
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return visibleText.length < 800 || res.status === 202 || res.status === 403;
}

function resolveAssetUrl(raw: string, baseUrl: string): string {
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("javascript:") ||
    trimmed.startsWith("#")
  ) {
    return trimmed;
  }
  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return trimmed;
  }
}

function resolveSrcsetUrls(srcset: string, baseUrl: string): string {
  return srcset
    .split(",")
    .map((entry) => {
      const parts = entry.trim().split(/\s+/);
      if (!parts[0]) return entry;
      parts[0] = resolveAssetUrl(parts[0], baseUrl);
      return parts.join(" ");
    })
    .join(", ");
}

function cloneMediaAndResolveUrls(html: string, baseUrl: string): string {
  let out = html;

  // Force eager image loading so company photos render right away
  out = out.replace(/\bloading\s*=\s*(["'])lazy\1/gi, 'loading="eager"');

  // Promote lazy-loaded image/video attributes (data-src, data-lazy-src, data-original, etc.)
  out = out.replace(/<(img|source|video)\b([^>]*)>/gi, (full, tag: string, attrs: string) => {
    let updatedAttrs = attrs;

    const srcMatch = updatedAttrs.match(/\bsrc\s*=\s*(["'])([^"']*)\1/i);
    const currentSrc = srcMatch ? srcMatch[2].trim() : "";
    const isPlaceholderSrc =
      !currentSrc ||
      currentSrc.startsWith("data:image/gif") ||
      currentSrc.startsWith("data:image/svg+xml") ||
      currentSrc === "about:blank";

    const lazySrcMatch = updatedAttrs.match(
      /\bdata-(?:lazy-src|original|src|url|hi-res-src)\s*=\s*(["'])([^"']+)\1/i
    );
    if (isPlaceholderSrc && lazySrcMatch) {
      const resolved = resolveAssetUrl(lazySrcMatch[2], baseUrl);
      if (srcMatch) {
        updatedAttrs = updatedAttrs.replace(
          /\bsrc\s*=\s*(["'])([^"']*)\1/i,
          `src="${resolved}"`
        );
      } else {
        updatedAttrs += ` src="${resolved}"`;
      }
    }

    const srcsetMatch = updatedAttrs.match(/\bsrcset\s*=\s*(["'])([^"']*)\1/i);
    const lazySrcsetMatch = updatedAttrs.match(
      /\bdata-(?:lazy-srcset|srcset)\s*=\s*(["'])([^"']+)\1/i
    );
    if (!srcsetMatch && lazySrcsetMatch) {
      updatedAttrs += ` srcset="${resolveSrcsetUrls(lazySrcsetMatch[2], baseUrl)}"`;
    }

    // Resolve relative src / poster / srcset attributes to absolute URLs
    updatedAttrs = updatedAttrs.replace(
      /\b(src|poster)\s*=\s*(["'])([^"']+)\2/gi,
      (_m, attrName: string, _q: string, val: string) =>
        `${attrName}="${resolveAssetUrl(val, baseUrl)}"`
    );
    updatedAttrs = updatedAttrs.replace(
      /\bsrcset\s*=\s*(["'])([^"']+)\1/gi,
      (_m, _q: string, val: string) => `srcset="${resolveSrcsetUrls(val, baseUrl)}"`
    );

    // Ensure autoplay videos can actually play inside browsers
    if (tag.toLowerCase() === "video" && /\bautoplay\b/i.test(updatedAttrs)) {
      if (!/\bmuted\b/i.test(updatedAttrs)) updatedAttrs += " muted";
      if (!/\bplaysinline\b/i.test(updatedAttrs)) updatedAttrs += " playsinline";
    }

    return `<${tag}${updatedAttrs}>`;
  });

  // Promote data-bg / data-background-image attributes into inline background-image styles
  out = out.replace(
    /<([a-z0-9]+)\b([^>]*\bdata-(?:bg|background|background-image)\s*=\s*(["'])([^"']+)\3[^>]*)>/gi,
    (full, tag: string, attrs: string, _q: string, bgVal: string) => {
      const resolvedBg = resolveAssetUrl(bgVal, baseUrl);
      if (!resolvedBg) return full;
      if (/\bstyle\s*=\s*(["'])([^"']*)\1/i.test(attrs)) {
        const nextAttrs = attrs.replace(
          /\bstyle\s*=\s*(["'])([^"']*)\1/i,
          (_m, _sq: string, styleBody: string) =>
            /background-image\s*:/i.test(styleBody)
              ? `style="${styleBody}"`
              : `style="${styleBody}${styleBody.trim().endsWith(";") || !styleBody.trim() ? "" : ";"}background-image:url('${resolvedBg}')"`
        );
        return `<${tag}${nextAttrs}>`;
      }
      return `<${tag}${attrs} style="background-image:url('${resolvedBg}')">`;
    }
  );

  // Resolve relative url(...) inside inline style attributes
  out = out.replace(
    /\bstyle\s*=\s*(["'])([^"']*url\([^)]+\)[^"']*)\1/gi,
    (_m, q: string, styleBody: string) => {
      const resolvedStyle = styleBody.replace(
        /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi,
        (_um: string, uq: string, urlVal: string) =>
          `url(${uq}${resolveAssetUrl(urlVal, baseUrl)}${uq})`
      );
      return `style=${q}${resolvedStyle}${q}`;
    }
  );

  return out;
}

function injectBaseHref(html: string, baseUrl: string): string {
  const escaped = baseUrl.replace(/"/g, "&quot;");
  const baseTag = `<base href="${escaped}" target="_blank">`;
  if (/<base\b/i.test(html)) {
    return html;
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, `<head$1>\n  ${baseTag}`);
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html([^>]*)>/i, `<html$1>\n<head>\n  ${baseTag}\n</head>`);
  }
  return `<!doctype html>\n<html>\n<head>\n  ${baseTag}\n</head>\n<body>\n${html}\n</body>\n</html>`;
}

function normalizePastedHtml(rawHtml: string): string {
  const cleaned = stripUnsafeFrameTags(rawHtml.trim());
  if (/<html[\s>]/i.test(cleaned)) {
    return cleaned;
  }
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Imported Website</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; color: #111827; background: #ffffff; line-height: 1.5; }
  </style>
</head>
<body>
${cleaned}
</body>
</html>`;
}

function extractGeneratedHtml(text: string): string {
  const fenced = text.match(/```(?:html)?\s*([\s\S]*?)```/i);
  const raw = (fenced ? fenced[1] : text).trim();
  const docStart = raw.search(/<!doctype\s+html|<html[\s>]/i);
  if (docStart >= 0) {
    return raw.slice(docStart).trim();
  }
  return raw;
}

async function importFromUrl(rawUrl: string): Promise<Response> {
  const parsed = normalizeWebsiteUrl(rawUrl);
  if (!parsed) {
    return jsonResponse(
      { error: "Please enter a valid website URL (for example, https://example.com)." },
      400
    );
  }

  if (isBlockedHostname(parsed.hostname)) {
    return jsonResponse(
      { error: "Local or private network addresses cannot be imported for security reasons." },
      400
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    clearTimeout(timeout);

    if (!res.ok) {
      return jsonResponse(
        {
          error: `Could not load "${parsed.hostname}" (server responded with HTTP ${res.status}). Check the URL or try pasting its HTML instead.`,
        },
        502
      );
    }

    const contentType = res.headers.get("content-type") || "";
    if (
      contentType &&
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml") &&
      !contentType.includes("text/plain")
    ) {
      return jsonResponse(
        {
          error: `The URL returned "${contentType}" instead of an HTML webpage.`,
        },
        400
      );
    }

    const rawText = await res.text();
    if (isAntiBotChallengePage(res, rawText)) {
      return jsonResponse(
        {
          error: `"${parsed.hostname}" is protected by an automated anti-bot check ("JavaScript is disabled / verify you are not a robot") and blocks server-side importing. Try another public website URL or describe the website you want to create instead.`,
        },
        403
      );
    }

    if (rawText.length > MAX_HTML_BYTES) {
      return jsonResponse(
        {
          error: "The imported page is larger than 2.5 MB. Try a lighter page or paste specific HTML.",
        },
        413
      );
    }

    if (!/<[a-z][\s\S]*>/i.test(rawText)) {
      return jsonResponse(
        { error: "The fetched URL did not contain valid HTML markup." },
        400
      );
    }

    const finalUrl = res.url || parsed.toString();
    const sanitized = stripUnsafeFrameTags(rawText);
    const withMedia = cloneMediaAndResolveUrls(sanitized, finalUrl);
    const htmlWithBase = injectBaseHref(withMedia, finalUrl);
    const title = extractHtmlTitle(htmlWithBase, parsed.hostname);

    return jsonResponse({
      ok: true,
      mode: "url",
      title,
      sourceUrl: finalUrl,
      html: htmlWithBase,
    });
  } catch (err: any) {
    clearTimeout(timeout);
    const message =
      err?.name === "AbortError"
        ? `Timed out while connecting to ${parsed.hostname}. Please check the URL and try again.`
        : `Unable to reach ${parsed.hostname}: ${err?.message || "network error"}.`;
    return jsonResponse({ error: message }, 502);
  }
}

async function generateFromPrompt(prompt: string): Promise<Response> {
  const trimmed = prompt.trim();
  if (trimmed.length < 5) {
    return jsonResponse(
      { error: "Please enter a slightly more detailed description of the website you want to create." },
      400
    );
  }

  const googleApiKey = (
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    ""
  ).trim();
  const openaiApiKey = (process.env.OPENAI_API_KEY || "").trim();

  if (!googleApiKey && !openaiApiKey) {
    return jsonResponse(
      {
        error:
          "AI website generation needs GEMINI_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY) configured in your environment (.env.local locally or Vercel Environment Variables). You can still import any live website URL or use 'Paste HTML instead' right now.",
      },
      400
    );
  }

  const modelName =
    process.env.AI_MODEL ||
    process.env.GEMINI_MODEL ||
    process.env.GEMINI_MODEL_FAST ||
    "gemini-flash-lite-latest";

  const googleProvider = googleApiKey
    ? createGoogleGenerativeAI({ apiKey: googleApiKey })
    : null;
  const openaiProvider = openaiApiKey
    ? createOpenAI({ apiKey: openaiApiKey })
    : null;

  const selectedModel = googleProvider
    ? googleProvider(modelName)
    : openaiProvider!(process.env.OPENAI_MODEL || "gpt-4o-mini");

  try {
    const result = await generateText({
      model: selectedModel,
      system: `You are F13 Web Creator, an expert web designer and frontend engineer.
Generate a complete, self-contained, responsive single-file HTML5 website matching the user's request.
Requirements:
- Output ONLY valid HTML starting with <!doctype html> and ending with </html>. No markdown fences or commentary.
- Include clean, modern CSS inside a <style> tag in <head> with Google Fonts (DM Sans / Plus Jakarta Sans or Playfair Display) and responsive @media rules for mobile/tablet/desktop.
- Build rich, realistic sections tailored to the prompt: top navigation bar with brand logo & CTA button, compelling hero section, offerings/menu/products/services grid (3-6 cards), about/story section, testimonials/reviews, contact/location/hours section, and footer.
- Every visible text element, heading, paragraph, button, section, and card must be cleanly structured HTML so it can be edited visually in an iframe editor.
- Do NOT include <script> tags.
- For visuals, use crisp inline <svg> illustrations/icons or CSS gradient/art cards instead of external stock URLs that could break.`,
      prompt: `Create a complete, high-craft responsive website for this request:\n\n"${trimmed}"`,
      maxRetries: 2,
    });

    const html = stripUnsafeFrameTags(extractGeneratedHtml(result.text || ""));
    if (!/<[a-z][\s\S]*>/i.test(html)) {
      return jsonResponse(
        { error: "The AI response did not produce valid HTML. Please try rephrasing your request." },
        502
      );
    }

    const title = extractHtmlTitle(html, trimmed.slice(0, 48));
    return jsonResponse({
      ok: true,
      mode: "prompt",
      title,
      prompt: trimmed,
      html,
    });
  } catch (err: any) {
    const msg = err?.message || "Failed to generate website with AI.";
    return jsonResponse({ error: `AI generation error: ${msg}` }, 502);
  }
}

export async function handleWebCreatorApi(body: any): Promise<Response> {
  try {
    const mode = body?.mode as WebCreatorInputMode | undefined;
    const input = typeof body?.input === "string" ? body.input : "";

    if (!input.trim()) {
      return jsonResponse(
        { error: "Please enter a website URL, website description, or HTML code." },
        400
      );
    }

    if (mode === "html") {
      if (!/<[a-z][\s\S]*>/i.test(input)) {
        return jsonResponse(
          { error: "Please paste valid HTML markup (for example, starting with <html> or <section>)." },
          400
        );
      }
      const html = normalizePastedHtml(input);
      const title = extractHtmlTitle(html, "Custom HTML Project");
      return jsonResponse({
        ok: true,
        mode: "html",
        title,
        html,
      });
    }

    if (mode === "url") {
      return await importFromUrl(input);
    }

    if (mode === "prompt") {
      return await generateFromPrompt(input);
    }

    // Auto-detect if mode omitted
    const detectedUrl = normalizeWebsiteUrl(input);
    if (detectedUrl) {
      return await importFromUrl(input);
    }
    return await generateFromPrompt(input);
  } catch (err: any) {
    console.error("[Web Creator API Error]:", err);
    return jsonResponse(
      { error: err?.message || "Unexpected Web Creator server error." },
      500
    );
  }
}

export async function handleWebCreatorAssetApi(
  targetRawUrl: string,
  refererRawUrl?: string,
  rangeHeader?: string
): Promise<Response> {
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
    const headers: Record<string, string> = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Referer: referer,
      Accept: "image/*,video/*,audio/*,text/css,*/*;q=0.8",
    };
    if (rangeHeader) {
      headers["Range"] = rangeHeader;
    }

    const upstream = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers,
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
      headers: outHeaders,
    });
  } catch {
    clearTimeout(timeout);
    return new Response("Failed to fetch asset", { status: 502 });
  }
}
