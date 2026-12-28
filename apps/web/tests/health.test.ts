import { expect, it } from "vitest";
import { apiOnline } from "../lib/health";

const healthy = { service: "chessmind-api", status: "ok" };
it("recognizes the ChessMind health contract", async () => {
  expect(await apiOnline(async () => Response.json(healthy))).toBe(true);
});
it.each([
  async () => Response.json(healthy, { status: 503 }),
  async () => Response.json({ status: "ok" }),
  async () => new Response("bad data"),
  async () => {
    throw new TypeError("offline");
  },
  async () => {
    throw new DOMException("timeout", "TimeoutError");
  },
])("degrades safely on failure %#", async (request) => {
  expect(await apiOnline(request)).toBe(false);
});
