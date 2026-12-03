
export async function onRequestPost({ request, env }) {
  try {
    if (!env.API18_KEY) {
      return Response.json(
        { error: "API18_KEY is missing." },
        { status: 500 }
      );
    }

    const body = await request.json();

    if (!body.image || !body.prompt) {
      return Response.json(
        { error: "Image URL and prompt are required." },
        { status: 400 }
      );
    }

    const response = await fetch(
      "https://api18.dev/v1/generate?wait=true",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.API18_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "zeus-1.0-image-to-video",
          image: body.image,
          prompt: body.prompt,
          resolution: body.resolution || "480p",
          duration: Number(body.duration || 5)
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const providerError = data.error;
      const message =
        typeof providerError === "string"
          ? providerError
          : providerError?.message ||
            data.message ||
            "Zeus generation failed.";

      return Response.json({
        success: false,
        error: message,
        errorType: providerError?.type || null,
        details: providerError?.details || null
      }, { status: response.status });
    }

    return Response.json(data, {
      status: response.status
    });

  } catch (error) {
    return Response.json({
      success: false,
      error: error.message || "Video generation failed."
    }, { status: 500 });
  }
}
