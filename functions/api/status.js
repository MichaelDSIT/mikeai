import { isDisabled } from "./_shared/guards.js";

export async function onRequestGet({ env }) {
  return Response.json({
    chatEnabled: !isDisabled(env, "CHAT_ENABLED"),
    imageEnabled: !isDisabled(env, "IMAGE_GENERATION_ENABLED"),
    videoEnabled: !isDisabled(env, "VIDEO_GENERATION_ENABLED"),
    falVideoEnabled: String(env.FAL_VIDEO_ENABLED || "").toLowerCase() === "true"
  }, { headers: { "Cache-Control": "no-store" } });
}
