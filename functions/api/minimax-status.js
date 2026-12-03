import { jsonError } from "./_shared/guards.js";

const MODEL = "minimax/h3-max/image-to-video";

export async function onRequestGet({ request, env }) {
  try {
    if (String(env.FAL_VIDEO_ENABLED || "").toLowerCase() !== "true")
      return jsonError("MiniMax through fal.ai is disabled until its content policy and billing are approved.", 403);
    const falKey = env.FAL_KEY;
    if (!falKey) return jsonError("FAL_KEY secret is missing.", 500);

    const requestId = new URL(request.url).searchParams.get("id");
    if (!requestId || requestId.length > 200) return jsonError("A valid request ID is required.", 400);

    const encodedId = encodeURIComponent(requestId);
    const base = `https://queue.fal.run/${MODEL}/requests/${encodedId}`;
    const headers = { Authorization: `Key ${falKey}` };

    const statusResponse = await fetch(`${base}/status`, { headers });
    const status = await statusResponse.json();
    if (!statusResponse.ok) return jsonError("MiniMax status check failed.", statusResponse.status);

    if (status.status === "FAILED") return Response.json({
      status: "FAILED", error: "MiniMax generation failed."
    }, { headers: { "Cache-Control": "no-store" } });

    if (status.status !== "COMPLETED") return Response.json({
      status: status.status || "IN_PROGRESS"
    }, { headers: { "Cache-Control": "no-store" } });

    const resultResponse = await fetch(base, { headers });
    const result = await resultResponse.json();
    if (!resultResponse.ok) return jsonError("Could not retrieve MiniMax result.", resultResponse.status);

    return Response.json({
      status: "COMPLETED",
      video: result.video?.url || null
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error.message || "Status check failed.", 500);
  }
}
