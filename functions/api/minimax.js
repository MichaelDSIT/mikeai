
const MODEL = "minimax/h3-max/image-to-video";

export async function onRequestPost({ request, env }) {
  try {
    if (!env.FAL) {
      return Response.json({ error: "FAL secret is missing." }, { status: 500 });
    }

    const body = await request.json();

    if (!body.image || !body.prompt) {
      return Response.json({
        error: "Image URL and prompt are required."
      }, { status: 400 });
    }

    const response = await fetch(`https://queue.fal.run/${MODEL}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${env.FAL}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        image_url: body.image,
        prompt: body.prompt,
        duration: Number(body.duration || 5),
        resolution: body.resolution || "768P",
        prompt_expansion_mode: "balanced",
        enable_safety_checker: true
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return Response.json({
        error: data.detail || data.message || "MiniMax request failed."
      }, { status: response.status });
    }

    return Response.json({
      success: true,
      request_id: data.request_id
    });

  } catch (error) {
    return Response.json({
      error: error.message || "MiniMax request failed."
    }, { status: 500 });
  }
}
