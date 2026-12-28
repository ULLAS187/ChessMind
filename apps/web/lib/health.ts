export async function apiOnline(
  request: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const url = new URL(
      "/health",
      process.env.CHESSMIND_API_URL ?? "http://127.0.0.1:8000",
    );
    const response = await request(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return false;
    const body: unknown = await response.json();
    return (
      typeof body === "object" &&
      body !== null &&
      "service" in body &&
      body.service === "chessmind-api" &&
      "status" in body &&
      body.status === "ok"
    );
  } catch {
    return false;
  }
}
