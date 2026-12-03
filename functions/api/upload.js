
const MAX_SIZE = 10 * 1024 * 1024;

const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/bmp": "bmp"
};

export async function onRequestPost({ request, env }) {
  try {
    if (!env.MEDIA_BUCKET) {
      return Response.json(
        { error: "R2 bucket binding is missing." },
        { status: 500 }
      );
    }

    if (!env.R2_PUBLIC_URL) {
      return Response.json(
        { error: "R2_PUBLIC_URL is not configured." },
        { status: 500 }
      );
    }

    const form = await request.formData();
    const file = form.get("image");

    if (!file || typeof file.arrayBuffer !== "function") {
      return Response.json(
        { error: "Please select an image." },
        { status: 400 }
      );
    }

    if (!TYPES[file.type]) {
      return Response.json(
        { error: "Use a JPEG, PNG, WEBP, or BMP image." },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE) {
      return Response.json(
        { error: "Image must be 10 MB or smaller." },
        { status: 400 }
      );
    }

    const key = `uploads/${crypto.randomUUID()}.${TYPES[file.type]}`;

    await env.MEDIA_BUCKET.put(key, await file.arrayBuffer(), {
      httpMetadata: {
        contentType: file.type,
        cacheControl: "public, max-age=31536000"
      }
    });

    const baseUrl = env.R2_PUBLIC_URL.replace(/\/+$/, "");
    const imageUrl = `${baseUrl}/${key}`;

    return Response.json({
      success: true,
      image: imageUrl,
      key
    });

  } catch (error) {
    return Response.json(
      { error: error.message || "Upload failed." },
      { status: 500 }
    );
  }
}
