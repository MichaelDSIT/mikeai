
export async function onRequestGet({ env }) {
  return Response.json({
    functionRunning: true,
    FAL: Boolean(env.FAL),
    FAL_KEY: Boolean(env.FAL_KEY)
  });
}
