
export async function onRequestGet() {
  return Response.json({
    ok: true,
    message: "MikeAI API function is deployed."
  });
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();

    if (!Array.isArray(body.messages)) {
      return Response.json(
        { error: "Messages are required." },
        { status: 400 }
      );
    }

    if (!env.CF_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
      return Response.json(
        { error: "Cloudflare AI environment variables are missing." },
        { status: 500 }
      );
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: body.messages,
          temperature: 0.7,
          max_tokens: 2048
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        {
          error:
            data.errors?.[0]?.message ||
            "Cloudflare AI request failed."
        },
        { status: response.status }
      );
    }

    return Response.json({
      choices: [
        {
          message: {
            role: "assistant",
            content:
              data.result?.response ||
              "The model returned an empty response."
          }
        }
      ]
    });
  } catch (error) {
    return Response.json(
      { error: error.message || "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}
