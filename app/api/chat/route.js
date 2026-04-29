import { getPersonaById } from "@/lib/personas";
import { createHash } from "crypto";

// Simple in-memory efficiency layer to avoid repeated Gemini calls.
// Cache is per Node.js process (good for dev / single-instance).
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const CACHE_MAX_ENTRIES = 200;

const cache =
  globalThis.__genaiChatCache && typeof globalThis.__genaiChatCache.get === "function"
    ? globalThis.__genaiChatCache
    : (globalThis.__genaiChatCache = new Map());
const inflight =
  globalThis.__genaiChatInflight && typeof globalThis.__genaiChatInflight.get === "function"
    ? globalThis.__genaiChatInflight
    : (globalThis.__genaiChatInflight = new Map());

const GEMINI_MODEL = "gemini-flash-latest";
const NVIDIA_DEFAULT_MODEL = "meta/llama-3.1-70b-instruct";
const MAX_INPUT_MESSAGES = 20;

function sanitizeMessages(messages) {
  if (!Array.isArray(messages)) {
    return [];
  }

  return messages
    .slice(-MAX_INPUT_MESSAGES)
    .filter((message) => {
      if (!message || typeof message !== "object") {
        return false;
      }

      if (message.role !== "user" && message.role !== "assistant") {
        return false;
      }

      return typeof message.content === "string" && message.content.trim().length > 0;
    })
    .map((message) => ({
      role: message.role,
      content: message.content.trim(),
    }));
}

function stableHash(input) {
  return createHash("sha256").update(String(input)).digest("hex");
}

function getGeminiContents(persona, userMessages) {
  return [
    {
      role: "user",
      parts: [{ text: persona.systemPrompt }],
    },
    ...userMessages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
  ];
}

function getNvidiaMessages(persona, userMessages) {
  return [
    { role: "system", content: persona.systemPrompt },
    ...userMessages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  ];
}

export async function POST(request) {
  try {
    const hasNvidia = Boolean(process.env.NVIDIA_API_KEY);
    const hasGemini = Boolean(process.env.GEMINI_API_KEY);

    if (!hasNvidia && !hasGemini) {
      return Response.json(
        {
          error: "Server is missing NVIDIA_API_KEY and GEMINI_API_KEY. Add at least one in .env.local and restart.",
        },
        { status: 500 },
      );
    }

    const body = await request.json();
    const persona = getPersonaById(body?.personaId);
    const userMessages = sanitizeMessages(body?.messages);

    if (userMessages.length === 0) {
      return Response.json(
        {
          error: "Please send at least one valid message.",
        },
        { status: 400 },
      );
    }

    // Efficiency layer: dedupe/cached responses for identical recent context.
    const lastUserMessage = userMessages[userMessages.length - 1];
    const contextSignature = userMessages
      .slice(-6)
      .map((m) => `${m.role}:${m.content.slice(0, 120)}`)
      .join("|");
    const cacheKey = stableHash(
      `${persona?.id || ""}|${lastUserMessage?.content || ""}|${contextSignature}`,
    );

    const now = Date.now();
    const cached = cache.get(cacheKey);
    if (cached && typeof cached === "object") {
      if (now - cached.createdAt <= CACHE_TTL_MS) {
        return Response.json(cached.value, { status: cached.status ?? 200 });
      }
      cache.delete(cacheKey);
    }

    const inFlightPromise = inflight.get(cacheKey);
    if (inFlightPromise) {
      const { status, value } = await inFlightPromise;
      return Response.json(value, { status: status ?? 200 });
    }

    const inFlight = (async () => {
      async function callNvidia() {
        const nvidiaModel = process.env.NVIDIA_MODEL || NVIDIA_DEFAULT_MODEL;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 30_000);
        try {
          const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
            method: "POST",
            signal: controller.signal,
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${process.env.NVIDIA_API_KEY}`,
            },
            body: JSON.stringify({
              model: nvidiaModel,
              messages: getNvidiaMessages(persona, userMessages),
              temperature: 0.7,
              top_p: 0.95,
              max_tokens: 384,
            }),
          }).finally(() => clearTimeout(timeout));

          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            const apiError =
              data?.error?.message ||
              data?.message ||
              `NVIDIA request failed with status ${response.status}`;
            return { status: response.status, value: { error: apiError } };
          }

          const assistantMessage = String(data?.choices?.[0]?.message?.content || "").trim();
          if (!assistantMessage) {
            return {
              status: 502,
              value: { error: "The model returned an empty response. Please try again." },
            };
          }

          return {
            status: 200,
            value: {
              message: assistantMessage,
              personaId: persona.id,
              personaName: persona.name,
              model: nvidiaModel,
            },
          };
        } catch (e) {
          const fallback = "Something went wrong while contacting the AI service. Please retry in a moment.";
          const message = typeof e?.message === "string" ? e.message : fallback;
          return { status: 500, value: { error: message } };
        }
      }

      async function callGemini() {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          GEMINI_MODEL,
        )}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 30_000);
        try {
          const response = await fetch(url, {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: getGeminiContents(persona, userMessages),
              generationConfig: {
                temperature: 0.7,
                topP: 0.95,
                maxOutputTokens: 384,
              },
            }),
          }).finally(() => clearTimeout(timeout));

          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            const apiError =
              data?.error?.message ||
              data?.message ||
              `Gemini request failed with status ${response.status}`;
            return { status: response.status, value: { error: apiError } };
          }

          const assistantMessage = String(
            data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || "").join("") || "",
          ).trim();
          if (!assistantMessage) {
            return {
              status: 502,
              value: { error: "The model returned an empty response. Please try again." },
            };
          }

          return {
            status: 200,
            value: {
              message: assistantMessage,
              personaId: persona.id,
              personaName: persona.name,
              model: GEMINI_MODEL,
            },
          };
        } catch (e) {
          const fallback = "Something went wrong while contacting the AI service. Please retry in a moment.";
          const message = typeof e?.message === "string" ? e.message : fallback;
          return { status: 500, value: { error: message } };
        }
      }

      let result;
      if (hasNvidia) {
        result = await callNvidia();
        // Fallback to Gemini for NVIDIA throttling, timeout-like failures, and server errors.
        if (hasGemini && result.status >= 429 && !result.value?.message) {
          result = await callGemini();
        } else if (
          hasGemini &&
          (result.status === 408 || result.status >= 500) &&
          !result.value?.message
        ) {
          result = await callGemini();
        }
      } else {
        result = await callGemini();
      }

      // Cache only successful responses.
      if (result.status === 200) {
        if (cache.size >= CACHE_MAX_ENTRIES) {
          const firstKey = cache.keys().next().value;
          if (firstKey) cache.delete(firstKey);
        }
        cache.set(cacheKey, { createdAt: Date.now(), status: 200, value: result.value });
      }

      return result;
    })();

    inflight.set(cacheKey, inFlight);
    try {
      const { status, value } = await inFlight;
      return Response.json(value, { status: status ?? 200 });
    } finally {
      inflight.delete(cacheKey);
    }
  } catch (error) {
    const fallback =
      "Something went wrong while contacting the AI service. Please retry in a moment.";
    const message = typeof error?.message === "string" ? error.message : fallback;

    return Response.json(
      {
        error: message,
      },
      { status: 500 },
    );
  }
}
