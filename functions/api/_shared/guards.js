export function isDisabled(env, name) {
  return String(env[name] || "").toLowerCase() === "false";
}

export async function enforceRateLimit(env, request, bindingName) {
  const limiter = env[bindingName];
  if (!limiter || typeof limiter.limit !== "function") return null;

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const result = await limiter.limit({ key: ip });

  if (!result.success) {
    return Response.json(
      { error: "Too many requests. Please wait a little before trying again." },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  return null;
}

export function tooLarge(request, maxBytes) {
  const length = Number(request.headers.get("Content-Length") || 0);
  return Number.isFinite(length) && length > maxBytes;
}

export function jsonError(message, status = 400) {
  return Response.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

export async function readJsonBody(request, maxBytes) {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    return { response: jsonError("Request body is too large.", 413) };
  }
  try {
    return { body: JSON.parse(raw) };
  } catch {
    return { response: jsonError("Request must contain valid JSON.", 400) };
  }
}
