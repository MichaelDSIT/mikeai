
const MODEL = "minimax/h3-max/image-to-video";

export async function onRequestGet({ request, env }) {
  try {
    if (!env.FAL) {
      return Response.json(
        { error: "FAL secret is missing." },
        { status: 500 }
      );
    }

    const requestId = new URL(request.url).searchParams.get("id");

    if (!requestId) {
      return Response.json(
        { error: "Missing request ID." },
        { status: 400 }
      );
    }

    const encodedId = encodeURIComponent(requestId);
    const base = `https://queue.fal.run/${MODEL}/requests/${encodedId}`;

    const statusResponse = await fetch(`${base}/status`, {
      headers: {
        Authorization: `Key ${env.FAL}`
      }
    });

    const status = await statusResponse.json();

    if (!statusResponse.ok) {
      return Response.json(
        {
          error: "MiniMax status check failed.",
          details: status
        },
        { status: statusResponse.status }
      );
    }

    if (status.status === "FAILED") {
      return Response.json({
        status: "FAILED",
        error: "MiniMax generation failed.",
        details: status
      });
    }

    if (status.status !== "COMPLETED") {
      return Response.json({
        status: status.status || "IN_PROGRESS",
        logs: status.logs || []
      });
    }

    const resultResponse = await fetch(base, {
      headers: {
        Authorization: `Key ${env.FAL}`
      }
    });

    const result = await resultResponse.json();

    if (!resultResponse.ok) {
      return Response.json(
        {
          error: "Could not retrieve MiniMax result.",
          details: result
        },
        { status: resultResponse.status }
      );
    }

    return Response.json({
      status: "COMPLETED",
      video: result.video?.url || null
    });

  } catch (error) {
    return Response.json(
      { error: error.message || "Status check failed." },
      { status: 500 }
    );
  }
}
