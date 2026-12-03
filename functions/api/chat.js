import { enforceRateLimit, isDisabled, jsonError, readJsonBody, tooLarge } from "./_shared/guards.js";

const MAX_BODY = 32 * 1024;
const MAX_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 8000;

export async function onRequestGet() {
  return Response.json({ ok: true, message: "MikeAI chat API is available." });
}

export async function onRequestPost({ request, env }) {
  try {
    if (isDisabled(env, "CHAT_ENABLED")) {
      return jsonError("Chat is temporarily disabled by the site owner.", 503);
    }
    if (tooLarge(request, MAX_BODY)) return jsonError("Chat request is too large.", 413);

    const limited = await enforceRateLimit(env, request, "CHAT_LIMITER");
    if (limited) return limited;

    const parsed = await readJsonBody(request, MAX_BODY);\n    if (parsed.response) return parsed.response;\n    const body = parsed.body;
    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > MAX_MESSAGES) {
      return jsonError("Send between 1 and 40 messages.", 400);
    }

    for (const message of body.messages) {
      if (!message || !["system", "user", "assistant"].includes(message.role) ||
          typeof message.content !== "string" || !message.content.trim() ||
          message.content.length > MAX_MESSAGE_CHARS) {
        return jsonError("A message is invalid or exceeds the 8,000-character limit.", 400);
      }
    }

    if (!env.CF_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
      return jsonError("Cloudflare AI environment variables are missing.", 500);
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: body.messages,
          temperature: 0.7,
          max_tokens: 1200
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return jsonError(data.errors?.[0]?.message || "Cloudflare AI request failed.", response.status);
    }

    return Response.json({
      choices: [{ message: {
        role: "assistant",
        content: data.result?.response || "The model returned an empty response."
      }}]
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error.message || "An unexpected server error occurred.", 500);
  }
}
