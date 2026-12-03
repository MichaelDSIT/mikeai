import { enforceRateLimit, isDisabled, jsonError, readJsonBody, tooLarge } from "./_shared/guards.js";

export async function onRequestPost({ request, env }) {
  try {
    if (isDisabled(env, "VIDEO_GENERATION_ENABLED"))
      return jsonError("Video generation is temporarily disabled by the site owner.", 503);
    if (tooLarge(request, 12 * 1024)) return jsonError("Video request is too large.", 413);
    const limited = await enforceRateLimit(env, request, "VIDEO_LIMITER");
    if (limited) return limited;

    if (!env.API18_KEY) return jsonError("API18_KEY is missing.", 500);
    const parsed = await readJsonBody(request, 12 * 1024);\n    if (parsed.response) return parsed.response;\n    const body = parsed.body;

    if (typeof body.image !== "string" || !/^https:\/\//i.test(body.image) ||
        typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 2500)
      return jsonError("A public HTTPS image URL and a prompt up to 2,500 characters are required.", 400);

    const resolution = String(body.resolution || "480p").toLowerCase();
    const duration = Number(body.duration || 5);
    if (!["480p", "720p"].includes(resolution)) return jsonError("Choose 480p or 720p.", 400);
    if (![5, 8].includes(duration)) return jsonError("Choose a supported 5- or 8-second duration.", 400);

    const response = await fetch("https://api18.dev/v1/generate?wait=true", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.API18_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "zeus-1.0-image-to-video",
        image: body.image,
        prompt: body.prompt.trim(),
        resolution,
        duration
      })
    });

    const data = await response.json();
    if (!response.ok) {
      const providerError = data.error;
      const message = typeof providerError === "string"
        ? providerError
        : providerError?.message || data.message || "Zeus generation failed.";
      return Response.json({
        success: false,
        error: message,
        errorType: providerError?.type || null,
        details: providerError?.details || null
      }, { status: response.status, headers: { "Cache-Control": "no-store" } });
    }

    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error.message || "Video generation failed.", 500);
  }
}
