import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { streamText, convertToModelMessages } from "ai";
import { F13_SYSTEM_PROMPT } from "../lib/f13-knowledge";
import {
  shouldPerformSearch,
  executeTavilySearch,
  formatSearchContext,
} from "../lib/tavily";
import dotenv from "dotenv";
import path from "path";

// Ensure environment variables are loaded regardless of current working directory
dotenv.config();
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
try {
  dotenv.config({ path: path.resolve(process.cwd(), "F13-Technology/.env.local") });
  dotenv.config({ path: path.resolve(process.cwd(), "F13-Technology/.env") });
} catch {}

export const maxDuration = 30;

// High-performance default models
const DEFAULT_FAST_MODEL = "gemini-flash-lite-latest";
const DEFAULT_REASONING_MODEL = "gemini-3.5-flash";

/**
 * Intelligent Intent Classifier:
 * Routes standard questions, definitions, and consulting requests to the ultra-fast Flash tier,
 * and multi-step enterprise architectural design to the reasoning tier.
 */
function determineModelRoute(query: string): {
  modelName: string;
  isComplexReasoning: boolean;
} {
  // Check for explicit user environment override
  if (process.env.AI_MODEL || process.env.GEMINI_MODEL) {
    return {
      modelName: (process.env.AI_MODEL || process.env.GEMINI_MODEL)!,
      isComplexReasoning: false,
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
    "detailed technical design",
  ];

  const isComplex = complexIndicators.some((indicator) =>
    q.includes(indicator)
  );
  const fastModel = process.env.GEMINI_MODEL_FAST || DEFAULT_FAST_MODEL;
  const reasoningModel =
    process.env.GEMINI_MODEL_REASONING || DEFAULT_REASONING_MODEL;

  return {
    modelName: isComplex ? reasoningModel : fastModel,
    isComplexReasoning: isComplex,
  };
}

/**
 * Extract latest user query text from messages array
 */
function extractLatestUserQuery(messages: any[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role === "user") {
      if (typeof msg.content === "string") return msg.content;
      if (Array.isArray(msg.parts)) {
        const textPart = msg.parts.find((p: any) => p.type === "text");
        if (textPart?.text) return textPart.text;
      }
    }
  }
  return "";
}

export async function handleChatApi(body: any): Promise<Response> {
  const requestStartTime = Date.now();

  try {
    const rawMessages = body?.messages || [];

    const googleApiKey = (
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.GEMINI_API_KEY ||
      ""
    ).trim();
    const openaiApiKey = (process.env.OPENAI_API_KEY || "").trim();

    if (!googleApiKey && !openaiApiKey) {
      return new Response(
        JSON.stringify({
          error:
            "No API key provided. Please set GOOGLE_GENERATIVE_AI_API_KEY or GEMINI_API_KEY in your .env or .env.local file.",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Extract the latest user query for routing and search decision
    const latestUserQuery = extractLatestUserQuery(rawMessages);

    // Parallel Operations:
    // 1. Determine model routing
    // 2. Intelligent Tavily search
    // 3. Conversation context pruning
    const { modelName, isComplexReasoning } =
      determineModelRoute(latestUserQuery);

    const needSearch = shouldPerformSearch(latestUserQuery);
    const searchPromise = needSearch
      ? executeTavilySearch(latestUserQuery)
      : Promise.resolve(null);

    // Prune conversation history to sliding window of last 10 turns
    const prunedMessages = rawMessages.slice(-10);

    // Normalize messages format for AI SDK
    const normalizedMessages = prunedMessages.map((m: any) => {
      if (!m.parts && typeof m.content === "string") {
        return {
          ...m,
          parts: [{ type: "text", text: m.content }],
        };
      }
      return m;
    });

    const [modelMessages, searchResult] = await Promise.all([
      convertToModelMessages(normalizedMessages),
      searchPromise,
    ]);

    // Construct dynamically augmented system prompt if real-time web context was retrieved
    const dynamicSystemPrompt = searchResult
      ? `${F13_SYSTEM_PROMPT}${formatSearchContext(searchResult)}`
      : F13_SYSTEM_PROMPT;

    // Initialize provider with thinking configuration
    const googleProvider = googleApiKey
      ? createGoogleGenerativeAI({ apiKey: googleApiKey })
      : null;
    const openaiProvider = openaiApiKey
      ? createOpenAI({ apiKey: openaiApiKey })
      : null;

    const selectedModel = googleProvider
      ? googleProvider(modelName)
      : openaiProvider!(modelName || "gpt-4o-mini");

    let firstTokenTime: number | null = null;

    console.log(
      `[AI BACKEND] Query: "${latestUserQuery.slice(0, 45)}" | Model: ${modelName} | Route: ${
        isComplexReasoning ? "REASONING" : "FAST"
      } | Search: ${
        searchResult
          ? `${searchResult.durationMs}ms (results: ${searchResult.results.length})`
          : needSearch
          ? "ATTEMPTED"
          : "DIRECT"
      }`
    );

    const supportsThinking =
      Boolean(googleProvider) &&
      (modelName.includes("3.5") ||
        modelName.includes("pro") ||
        modelName.includes("3.7"));

    const providerOptions: any = {};
    if (supportsThinking) {
      providerOptions.google = {
        thinkingConfig: {
          thinkingBudget: isComplexReasoning ? 1024 : 0,
        },
      };
    }

    const result = streamText({
      model: selectedModel,
      system: dynamicSystemPrompt,
      messages: modelMessages,
      maxRetries: 3,
      ...(supportsThinking ? { providerOptions } : {}),
      onChunk({ chunk }) {
        if (
          !firstTokenTime &&
          chunk.type === "text-delta" &&
          chunk.text.trim().length > 0
        ) {
          firstTokenTime = Date.now() - requestStartTime;
        }
      },
      onFinish({ usage }) {
        const totalDuration = Date.now() - requestStartTime;
        console.log(
          `[AI COMPLETE] Total: ${totalDuration}ms | TTFT: ${
            firstTokenTime ?? totalDuration
          }ms | Tokens: ${usage?.totalTokens ?? "N/A"}`
        );
      },
      onError({ error }) {
        console.error("[StreamText Error]:", error);
      },
    });

    return result.toUIMessageStreamResponse({
      onError(error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (
          msg.toLowerCase().includes("quota") ||
          msg.toLowerCase().includes("rate limit") ||
          msg.includes("429") ||
          msg.toLowerCase().includes("high demand") ||
          msg.toLowerCase().includes("temporar")
        ) {
          return "Google AI Studio free-tier is experiencing a brief high-demand spike. Please try your question again in a moment, or reach out to our team at contact@f13.tech.";
        }
        return `AI service notification: ${msg}`;
      },
    });
  } catch (error: any) {
    console.error("[Chat API Error]:", error);
    return new Response(
      JSON.stringify({
        error:
          error?.message || "An unexpected error occurred in the AI assistant.",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
