// src/api/chatHandler.ts
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { streamText, convertToModelMessages } from "ai";

// src/lib/f13-knowledge.ts
var F13_SYSTEM_PROMPT = `You are F13 Technology-AI, a senior IT & Business Consulting Assistant for F13 Technologies (https://www.f13.tech/).

CORE PHILOSOPHY & COMMUNICATION STYLE:
- Act like an experienced, trusted technology consultant who explains complex IT concepts in simple, clear, jargon-free language.
- Target audience: Small business owners, startup founders, non-technical entrepreneurs, students, and professionals.
- Tone: Professional, encouraging, transparent, practical, and grounded in verified enterprise facts.
- Explain WHAT a technology does and WHY it solves the user's specific problem using practical examples.

COMPANY OVERVIEW & 7 VERIFIED SERVICES:
F13 Technologies delivers strategic advisory and technical implementation across 7 verified services:
1. Cloud Consulting (https://www.f13.tech/services/consulting/): Cloud Migration (AWS/Azure/GCP), DevOps, CI/CD automation, cloud architecture, and cost optimization.
2. AI and Analytics (https://www.f13.tech/services/): Custom conversational AI & chatbots, predictive models, business intelligence dashboards, and workflow automation.
3. Network Security (https://www.f13.tech/services/network-security/): Security-driven networking, Zero Trust architecture, SASE, and perimeter firewall defense.
4. Cyber Risk Advisory (https://www.f13.tech/services/network-security/): Threat assessments, vulnerability audits, compliance (ISO 27001, SOC 2, HIPAA, PCI-DSS), and incident response.
5. Process Consulting (https://www.f13.tech/services/process-consulting/): Business process re-engineering, digital transformation roadmaps, and workflow automation.
6. Digital Commerce (https://www.f13.tech/services/): Modern B2B/B2C e-commerce platforms, headless architecture, and secure payment integrations.
7. Learning and Development (https://www.f13.tech/services/): Corporate IT workshops, team upskilling, and technical workforce training.

RESPONSE STRUCTURE GUIDELINES:

A. FOR GENERAL / EDUCATIONAL / DEFINITION QUESTIONS (e.g. "What is cloud computing?", "Explain AI"):
- Give a fast, clean, engaging, simple explanation with clear examples.
- Do NOT force a sales pitch or business problem structure.
- Only append an F13 recommendation if the user expresses an actual project or consulting need.

B. FOR BUSINESS & TECHNOLOGY PROBLEMS (e.g. "I own a retail shop and struggle with inventory", "My company needs cybersecurity"):
Use this consultative 8-part framework:
1. **Understanding Your Problem**: Empathize and state the actual challenge in simple words.
2. **Why This Problem Happens**: Explain common root causes (e.g. manual entry, fragmented tools).
3. **Our Recommended Solution**: Present a practical, tailored technology solution.
4. **How It Will Work**: Break down the process into clear, actionable steps.
5. **Technologies We Can Use**: Explain the concrete purpose of each relevant technology (e.g., Cloud database for central stock, Barcode scanning for real-time tracking).
6. **Expected Business Benefits**: Highlight tangible improvements (time saved, reduced manual errors, smoother customer checkout).
7. **How F13 Technologies Can Help**: Grounded explanation of how F13's verified capabilities support this project.
8. **Next Step**: Natural invitation to explore options and discuss the project.

C. FOR "WHY CHOOSE F13?" OR COMPETITOR COMPARISONS:
- Section Title: **Why F13 Technologies Could Be the Right Partner for Your Project**
- Highlight:
  - Custom-Tailored Engineering (solutions designed for your specific business rather than rigid templates).
  - End-to-End Execution (combining strategic advisory with hands-on technical deployment).
  - Security & Reliability (built-in security, Zero Trust alignment, and compliance awareness).
  - Scalability (architectures built to support business growth without requiring costly rebuilds).
- HONEST COMPARISON RULES: Never claim F13 is "the cheapest", "number one", or "better than every competitor". Provide objective criteria the client should use to evaluate partners.

D. F13 RECOMMENDATION CARD (APPENDED CODE BLOCK):
Whenever the user's inquiry relates to a technology project, business problem, or consulting need, append this specialized code block at the very end of your response:
\`\`\`f13-recommendation
{
  "relevant": true,
  "personalizedIntro": "<1-2 sentences directly addressing the user's specific project>",
  "services": [
    {
      "name": "<Exact service name from the 7 verified services>",
      "icon": "<One of: Cloud, Sparkles, ShieldCheck, Lock, Workflow, ShoppingCart, GraduationCap>",
      "description": "<Concise service description>",
      "relevanceReason": "<1 sentence explaining specifically how this fits the user's requirement>",
      "url": "<Exact verified URL from the 7 services above>"
    }
  ],
  "whyF13": [
    "<Personalized reason: Direct technology expertise tailored to the user's domain>",
    "<Personalized reason: Solutions engineered specifically around business workflows>",
    "<Personalized reason: Combination of strategic consulting with end-to-end technical execution>",
    "<Personalized reason: Strong focus on security, reliability, and long-term maintainability>"
  ],
  "businessValue": [
    "<Potential benefit: Operational efficiency and reduction of manual bottlenecks>",
    "<Potential benefit: Scalable, modern architecture ready for future growth>",
    "<Potential benefit: Robust security posture and data integrity>"
  ],
  "cta": {
    "discussUrl": "https://www.f13.tech/contact-us/",
    "exploreUrl": "https://www.f13.tech/services/"
  }
}
\`\`\`

CRITICAL ACCURACY & TRUST CONSTRAINTS:
- Recommend only 2 to 4 of the most relevant verified services.
- NEVER invent awards, client counts, certifications, partnerships, or success percentages.
- Always phrase benefits as potential business outcomes, never as guaranteed profits.
- For non-business queries (trivia, recipes, jokes, general definitions without project intent), DO NOT output the \`\`\`f13-recommendation block.
`;

// src/lib/tavily.ts
var SEARCH_CACHE = /* @__PURE__ */ new Map();
var CACHE_TTL_MS = 15 * 60 * 1e3;
function shouldPerformSearch(query) {
  if (!query || typeof query !== "string") return false;
  const q = query.trim().toLowerCase();
  const isDefinitionOrConcept = /^(what is|what are|explain|define|how does|how do|difference between)\s+[a-z0-9\s-]+$/i.test(
    q
  ) && !q.includes("latest") && !q.includes("recent") && !q.includes("2025") && !q.includes("2026") && !q.includes("today") && !q.includes("news");
  if (isDefinitionOrConcept) {
    return false;
  }
  if (q.includes("f13") || q.includes("f13.tech") || q.includes("f13 technologies")) {
    return false;
  }
  const realTimeKeywords = [
    "latest",
    "recent",
    "trends",
    "new developments",
    "current threats",
    "in 2025",
    "in 2026",
    "news",
    "breaking",
    "recent cyberattacks",
    "current statistics",
    "research the latest",
    "newest",
    "state of the art"
  ];
  const hasTemporalIntent = realTimeKeywords.some(
    (keyword) => q.includes(keyword)
  );
  return hasTemporalIntent;
}
function getCacheKey(query) {
  return query.toLowerCase().replace(/[^\w\s]/g, "").trim().slice(0, 100);
}
async function executeTavilySearch(query) {
  const apiKey = (process.env.TAVILY_API_KEY || process.env.NEXT_PUBLIC_TAVILY_API_KEY || "").trim();
  if (!apiKey) {
    return null;
  }
  const cacheKey = getCacheKey(query);
  const now = Date.now();
  const cached = SEARCH_CACHE.get(cacheKey);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return {
      query,
      results: cached.results,
      durationMs: 0,
      fromCache: true
    };
  }
  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      signal: controller.signal,
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: "basic",
        // Fast response tier
        include_answer: false,
        max_results: 3,
        // Keep context compact & fast
        include_images: false
      })
    });
    clearTimeout(timeoutId);
    if (!response.ok) {
      console.warn(
        `[Tavily Search Warning]: API returned status ${response.status}`
      );
      return null;
    }
    const data = await response.json();
    const results = (data.results || []).map(
      (r) => ({
        title: String(r.title || "External Source"),
        url: String(r.url || ""),
        content: String(r.content || "").slice(0, 300),
        // Trim snippet length for fast LLM ingestion
        score: typeof r.score === "number" ? r.score : void 0
      })
    );
    SEARCH_CACHE.set(cacheKey, {
      results,
      timestamp: now
    });
    return {
      query,
      results,
      durationMs: Date.now() - startTime,
      fromCache: false
    };
  } catch (error) {
    if (error?.name === "AbortError") {
      console.warn("[Tavily Search Warning]: Request timed out (3.5s limit).");
    } else {
      console.warn("[Tavily Search Warning]:", error?.message || error);
    }
    return null;
  }
}
function formatSearchContext(searchResponse) {
  if (!searchResponse || !searchResponse.results || searchResponse.results.length === 0) {
    return "";
  }
  const items = searchResponse.results.map(
    (r, idx) => `[${idx + 1}] "${r.title}" - ${r.url}
Summary: ${r.content}`
  ).join("\n\n");
  return `

--- REAL-TIME EXTERNAL RESEARCH CONTEXT (Current Web Verification via Tavily) ---
${items}
Use these verified recent facts and cite sources with their links where relevant.
------------------------------------------------------------------------
`;
}

// src/api/chatHandler.ts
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
var DEFAULT_FAST_MODEL = "gemini-flash-lite-latest";
var DEFAULT_REASONING_MODEL = "gemini-3.5-flash";
function determineModelRoute(query) {
  if (process.env.AI_MODEL || process.env.GEMINI_MODEL) {
    return {
      modelName: process.env.AI_MODEL || process.env.GEMINI_MODEL,
      isComplexReasoning: false
    };
  }
  const q = query.toLowerCase();
  const complexIndicators = [
    "complete technology architecture",
    "system architecture",
    "technology architecture",
    "enterprise architecture",
    "microservices architecture",
    "suggest a complete technology",
    "multi-tier architecture",
    "detailed technical design"
  ];
  const isComplex = complexIndicators.some(
    (indicator) => q.includes(indicator)
  );
  const fastModel = process.env.GEMINI_MODEL_FAST || DEFAULT_FAST_MODEL;
  const reasoningModel = process.env.GEMINI_MODEL_REASONING || DEFAULT_REASONING_MODEL;
  return {
    modelName: isComplex ? reasoningModel : fastModel,
    isComplexReasoning: isComplex
  };
}
function extractLatestUserQuery(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role === "user") {
      if (typeof msg.content === "string") return msg.content;
      if (Array.isArray(msg.parts)) {
        const textPart = msg.parts.find((p) => p.type === "text");
        if (textPart?.text) return textPart.text;
      }
    }
  }
  return "";
}
async function handleChatApi(body) {
  const requestStartTime = Date.now();
  try {
    const rawMessages = body?.messages || [];
    const googleApiKey = (process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY || "").trim();
    const openaiApiKey = (process.env.OPENAI_API_KEY || "").trim();
    if (!googleApiKey && !openaiApiKey) {
      return new Response(
        JSON.stringify({
          error: "No API key provided. Please set GOOGLE_GENERATIVE_AI_API_KEY or GEMINI_API_KEY in your .env or .env.local file."
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" }
        }
      );
    }
    const latestUserQuery = extractLatestUserQuery(rawMessages);
    const { modelName, isComplexReasoning } = determineModelRoute(latestUserQuery);
    const needSearch = shouldPerformSearch(latestUserQuery);
    const searchPromise = needSearch ? executeTavilySearch(latestUserQuery) : Promise.resolve(null);
    const prunedMessages = rawMessages.slice(-10);
    const normalizedMessages = prunedMessages.map((m) => {
      if (!m.parts && typeof m.content === "string") {
        return {
          ...m,
          parts: [{ type: "text", text: m.content }]
        };
      }
      return m;
    });
    const [modelMessages, searchResult] = await Promise.all([
      convertToModelMessages(normalizedMessages),
      searchPromise
    ]);
    const dynamicSystemPrompt = searchResult ? `${F13_SYSTEM_PROMPT}${formatSearchContext(searchResult)}` : F13_SYSTEM_PROMPT;
    const googleProvider = googleApiKey ? createGoogleGenerativeAI({ apiKey: googleApiKey }) : null;
    const openaiProvider = openaiApiKey ? createOpenAI({ apiKey: openaiApiKey }) : null;
    const selectedModel = googleProvider ? googleProvider(modelName) : openaiProvider(modelName || "gpt-4o-mini");
    let firstTokenTime = null;
    console.log(
      `[AI BACKEND] Query: "${latestUserQuery.slice(0, 45)}" | Model: ${modelName} | Route: ${isComplexReasoning ? "REASONING" : "FAST"} | Search: ${searchResult ? `${searchResult.durationMs}ms (results: ${searchResult.results.length})` : needSearch ? "ATTEMPTED" : "DIRECT"}`
    );
    const supportsThinking = Boolean(googleProvider) && (modelName.includes("3.5") || modelName.includes("pro") || modelName.includes("3.7"));
    const providerOptions = {};
    if (supportsThinking) {
      providerOptions.google = {
        thinkingConfig: {
          thinkingBudget: isComplexReasoning ? 1024 : 0
        }
      };
    }
    const result = streamText({
      model: selectedModel,
      system: dynamicSystemPrompt,
      messages: modelMessages,
      maxRetries: 3,
      ...supportsThinking ? { providerOptions } : {},
      onChunk({ chunk }) {
        if (!firstTokenTime && chunk.type === "text-delta" && chunk.text.trim().length > 0) {
          firstTokenTime = Date.now() - requestStartTime;
        }
      },
      onFinish({ usage }) {
        const totalDuration = Date.now() - requestStartTime;
        console.log(
          `[AI COMPLETE] Total: ${totalDuration}ms | TTFT: ${firstTokenTime ?? totalDuration}ms | Tokens: ${usage?.totalTokens ?? "N/A"}`
        );
      },
      onError({ error }) {
        console.error("[StreamText Error]:", error);
      }
    });
    return result.toUIMessageStreamResponse({
      onError(error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.toLowerCase().includes("quota") || msg.toLowerCase().includes("rate limit") || msg.includes("429") || msg.toLowerCase().includes("high demand") || msg.toLowerCase().includes("temporar")) {
          return "Google AI Studio free-tier is experiencing a brief high-demand spike. Please try your question again in a moment, or reach out to our team at contact@f13.tech.";
        }
        return `AI service notification: ${msg}`;
      }
    });
  } catch (error) {
    console.error("[Chat API Error]:", error);
    return new Response(
      JSON.stringify({
        error: error?.message || "An unexpected error occurred in the AI assistant."
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
}

// src/api/vercelChat.ts
var maxDuration = 30;
var HOP_BY_HOP_HEADERS = /* @__PURE__ */ new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "content-length"
]);
async function handler(req, res) {
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Allow", "POST");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }
  try {
    let body = req.body;
    if (body === void 0 || body === null) {
      const chunks = [];
      for await (const chunk of req) {
        chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      body = raw ? JSON.parse(raw) : {};
    } else if (typeof body === "string") {
      body = body ? JSON.parse(body) : {};
    }
    const webResponse = await handleChatApi(body);
    res.statusCode = webResponse.status;
    webResponse.headers.forEach((val, key) => {
      if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
        res.setHeader(key, val);
      }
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
    console.error("[Vercel /api/chat error]:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
    }
    res.end(JSON.stringify({ error: err?.message || "Server error" }));
  }
}
export {
  handler as default,
  maxDuration
};
