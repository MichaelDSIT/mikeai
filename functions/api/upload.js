import { enforceRateLimit, jsonError, tooLarge } from "./_shared/guards.js";

const MAX_SIZE = 10 * 1024 * 1024;
const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/bmp": "bmp"
};

function matchesFileType(bytes, type) {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (type === "image/webp") return bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (type === "image/bmp") return bytes[0] === 0x42 && bytes[1] === 0x4d;
  return false;
}

export async function onRequestPost({ request, env }) {
  try {
    if (tooLarge(request, MAX_SIZE + 64 * 1024)) return jsonError("Image must be 10 MB or smaller.", 413);
    const limited = await enforceRateLimit(env, request, "UPLOAD_LIMITER");
    if (limited) return limited;

    if (!env.MEDIA_BUCKET || !env.R2_PUBLIC_URL)
      return jsonError("R2 bucket or public URL is not configured.", 500);

    const form = await request.formData();
    const file = form.get("image");
    if (!file || typeof file.arrayBuffer !== "function") return jsonError("Please select an image.", 400);
    if (!TYPES[file.type]) return jsonError("Use a JPEG, PNG, WEBP, or BMP image.", 400);
    if (file.size > MAX_SIZE) return jsonError("Image must be 10 MB or smaller.", 413);

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!matchesFileType(bytes, file.type)) return jsonError("The file contents do not match the selected image type.", 400);

    const key = `uploads/${crypto.randomUUID()}.${TYPES[file.type]}`;
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000" }
    });

    const baseUrl = env.R2_PUBLIC_URL.replace(/\\/+$/, "");
    return Response.json({ success: true, image: `${baseUrl}/${key}`, key }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    return jsonError(error.message || "Upload failed.", 500);
  }
}
