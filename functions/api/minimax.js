import { enforceRateLimit, jsonError, tooLarge } from "./_shared/guards.js";

const MODEL = "minimax/h3-max/image-to-video";

export async function onRequestPost({ request, env }) {
  try {
    // Explicit opt-in only: this provider has content restrictions that may not
    // match MikeAI's intended use. Keep it disabled unless deliberately reviewed.
    if (String(env.FAL_VIDEO_ENABLED || "").toLowerCase() !== "true")
      return jsonError("MiniMax through fal.ai is disabled until its content policy and billing are approved.", 403);
    if (tooLarge(request, 12 * 1024)) return jsonError("Video request is too large.", 413);
    const limited = await enforceRateLimit(env, request, "VIDEO_LIMITER");
    if (limited) return limited;

    const falKey = env.FAL_KEY;
    if (!falKey) return jsonError("FAL_KEY secret is missing.", 500);

    const body = await request.json();
    if (typeof body.image !== "string" || !/^https:\/\//i.test(body.image) ||
        typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 2500)
      return jsonError("A public HTTPS image URL and a prompt up to 2,500 characters are required.", 400);

    const duration = Number(body.duration || 5);
    const resolution = String(body.resolution || "768P").toUpperCase();
    if (![5, 8].includes(duration)) return jsonError("Choose a supported 5- or 8-second duration.", 400);
    if (!["480P", "768P", "1080P"].includes(resolution)) return jsonError("Choose a supported resolution.", 400);

    const response = await fetch(`https://queue.fal.run/${MODEL}`, {
      method: "POST",
      headers: { Authorization: `Key ${falKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        image_url: body.image,
        prompt: body.prompt.trim(),
        duration,
        resolution,
        prompt_expansion_mode: "balanced",
        enable_safety_checker: true
      })
    });

    const data = await response.json();
    if (!response.ok) return Response.json({
      error: data.detail || data.message || "MiniMax request failed."
    }, { status: response.status, headers: { "Cache-Control": "no-store" } });

    return Response.json({ success: true, request_id: data.request_id }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    return jsonError(error.message || "MiniMax request failed.", 500);
  }
}
