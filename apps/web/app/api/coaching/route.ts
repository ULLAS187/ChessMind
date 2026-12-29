export async function POST(request: Request) {
  try {
    if (
      request.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return new Response(null, { status: 415 });
    const body = await request.text();
    if (body.length > 2048) return new Response(null, { status: 413 });
    const result = await fetch(
      new URL(
        "/coaching",
        process.env.CHESSMIND_API_URL ?? "http://127.0.0.1:8000",
      ),
      {
        method: "POST",
        body,
        headers: { "content-type": "application/json" },
        signal: AbortSignal.timeout(5000),
        redirect: "error",
        cache: "no-store",
      },
    );
    if (result.ok) return Response.json(await result.json());
  } catch {
    // Gameplay falls back identically on connection, timeout and decoding failures.
  }
  return new Response(null, { status: 503 });
}
