
const MAX_PROMPT = 2048;

export async function onRequestPost({ request, env }) {
  try {
    if (
      !env.CF_ACCOUNT_ID ||
      !env.CLOUDFLARE_API_TOKEN ||
      !env.MEDIA_BUCKET ||
      !env.R2_PUBLIC_URL
    ) {
      return Response.json({
        error: "Cloudflare credentials or R2 configuration is missing."
      }, { status: 500 });
    }

    const { prompt } = await request.json();

    if (
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.length > MAX_PROMPT
    ) {
      return Response.json({
        error: "Enter an image prompt up to 2048 characters."
      }, { status: 400 });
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
      return Response.json({
        error: data.errors?.[0]?.message ||
          "Image generation failed."
      }, { status: response.status || 502 });
    }

    if (!data.result?.image) {
      return Response.json({
        error: "The image model returned no image."
      }, { status: 502 });
    }

    const binary = Uint8Array.from(
      atob(data.result.image),
      c => c.charCodeAt(0)
    );

    const key = `generated/${crypto.randomUUID()}.jpg`;

    await env.MEDIA_BUCKET.put(key, binary, {
      httpMetadata: {
        contentType: "image/jpeg",
        cacheControl: "public, max-age=31536000"
      }
    });

    const base = env.R2_PUBLIC_URL.replace(/\/+$/, "");
    const imageUrl = `${base}/${key}`;

    return Response.json({
      success: true,
      image: imageUrl,
      key
    });

  } catch (error) {
    return Response.json({
      error: error.message || "Image generation failed."
    }, { status: 500 });
  }
}
