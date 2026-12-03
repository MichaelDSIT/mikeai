
const MAX_PROMPT = 2048;

function detectImageFormat(bytes) {
  // PNG
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { extension: "png", type: "image/png" };
  }

  // JPEG
  if (
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { extension: "jpg", type: "image/jpeg" };
  }

  // WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { extension: "webp", type: "image/webp" };
  }

  return null;
}

export async function onRequestPost({ request, env }) {
  try {
    if (
      !env.CF_ACCOUNT_ID ||
      !env.CLOUDFLARE_API_TOKEN ||
      !env.MEDIA_BUCKET ||
      !env.R2_PUBLIC_URL
    ) {
      return Response.json(
        { error: "Cloudflare credentials or R2 configuration are missing." },
        { status: 500 }
      );
    }

    const { prompt } = await request.json();

    if (
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.length > MAX_PROMPT
    ) {
      return Response.json(
        { error: "Enter an image prompt up to 2048 characters." },
        { status: 400 }
      );
    }

    const endpoint =
      `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-1-schnell`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt: prompt.trim(),
        steps: 4
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      return Response.json(
        {
          error:
            data.errors?.[0]?.message ||
            "Image generation failed."
        },
        { status: response.status || 502 }
      );
    }

    if (!data.result?.image) {
      return Response.json(
        { error: "The image model returned no image." },
        { status: 502 }
      );
    }

    const binary = Uint8Array.from(
      atob(data.result.image),
      c => c.charCodeAt(0)
    );

    const format = detectImageFormat(binary);

    if (!format) {
      return Response.json(
        { error: "Cloudflare returned an unsupported image format." },
        { status: 502 }
      );
    }

    const key =
      `generated/${crypto.randomUUID()}.${format.extension}`;

    await env.MEDIA_BUCKET.put(key, binary, {
      httpMetadata: {
        contentType: format.type,
        cacheControl: "public, max-age=31536000"
      }
    });

    const base = env.R2_PUBLIC_URL.replace(/\/+$/, "");
    const imageUrl = `${base}/${key}`;

    return Response.json({
      success: true,
      image: imageUrl,
      key,
      format: format.type
    });

  } catch (error) {
    return Response.json(
      { error: error.message || "Image generation failed." },
      { status: 500 }
    );
  }
}
