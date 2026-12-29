async function forward(request: Request) {
  const method = request.method;
  if (
    request.headers.get("x-chessmind") !== "profile" ||
    !/^(127\.0\.0\.1|localhost|\[::1\])(:[0-9]+)?$/.test(
      request.headers.get("host") ?? "",
    )
  )
    return new Response(null, { status: 403 });
  try {
    const url = new URL(
      method === "POST"
        ? "/profile/games"
        : method === "GET"
          ? "/profile/export"
          : "/profile",
      process.env.CHESSMIND_API_URL ?? "http://127.0.0.1:8000",
    );
    if (
      url.protocol !== "http:" ||
      !["127.0.0.1", "[::1]", "localhost"].includes(url.hostname)
    )
      throw Error();
    const body = method === "POST" ? await request.text() : undefined;
    if (body && body.length > 4000000)
      return new Response(null, { status: 413 });
    const response = await fetch(url, {
      method,
      body,
      headers: { "content-type": "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return new Response(null, { status: response.status });
    if (method === "GET")
      return Response.json(await response.json(), {
        headers: { "Cache-Control": "no-store" },
      });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
export { forward as POST, forward as GET, forward as DELETE };
