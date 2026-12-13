import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createBeenThereClient } from "./index.ts";

describe("createBeenThereClient", () => {
  it("attaches Bearer authorization header when getAuthToken returns a token", async () => {
    let capturedAuthHeader: string | null = null;

    const mockFetch: typeof fetch = async (input) => {
      const req = input as Request;
      capturedAuthHeader = req.headers.get("Authorization");
      return new Response(
        JSON.stringify({
          status: "ok",
          version: "0.1.0",
          timestamp: "2026-12-13T00:00:00Z",
          dependencies: { postgres: "ok", redis: "ok" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const client = createBeenThereClient({
      baseUrl: "http://localhost:8080",
      getAuthToken: async () => "clerk-jwt-token",
    });

    const result = await client.GET("/v1/health", { fetch: mockFetch });
    assert.equal(capturedAuthHeader, "Bearer clerk-jwt-token");
    assert.equal(result.data?.status, "ok");
  });

  it("omits Authorization header when getAuthToken resolves to null", async () => {
    let capturedAuthHeader: string | null = "unexpected";

    const mockFetch: typeof fetch = async (input) => {
      const req = input as Request;
      capturedAuthHeader = req.headers.get("Authorization");
      return new Response(
        JSON.stringify({
          status: "ok",
          version: "0.1.0",
          timestamp: "2026-12-13T00:00:00Z",
          dependencies: { postgres: "ok", redis: "ok" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const client = createBeenThereClient({
      baseUrl: "http://localhost:8080",
      getAuthToken: () => null,
    });

    await client.GET("/v1/health", { fetch: mockFetch });
    assert.equal(capturedAuthHeader, null);
  });
});
