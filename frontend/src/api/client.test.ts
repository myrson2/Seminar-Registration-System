import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { apiFetch, ApiError } from "./client";

describe("apiFetch", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns parsed JSON data on 200 OK", async () => {
    const mockData = { status: "ok" };
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockData,
    });

    const result = await apiFetch<{ status: string }>("/health");
    expect(result).toEqual(mockData);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8000/health",
      expect.objectContaining({
        headers: expect.any(Headers),
      })
    );
  });

  it("returns undefined on 204 No Content", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: async () => {
        throw new Error("No body");
      },
    });

    const result = await apiFetch<void>("/api/logout", { method: "POST" });
    expect(result).toBeUndefined();
  });

  it("throws typed ApiError on 409 conflict envelope", async () => {
    const errorPayload = {
      code: "event_full",
      message: "Event has reached maximum capacity",
    };
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => errorPayload,
    });

    await expect(apiFetch("/api/register")).rejects.toSatisfy(
      (err: unknown) => {
        return (
          err instanceof ApiError &&
          err.status === 409 &&
          err.code === "event_full" &&
          err.message === "Event has reached maximum capacity" &&
          err.details === undefined
        );
      }
    );
  });

  it("preserves details array on 422 validation_error", async () => {
    const errorPayload = {
      code: "validation_error",
      message: "Request validation failed",
      details: [{ field: "email", message: "Field required" }],
    };
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => errorPayload,
    });

    await expect(apiFetch("/api/events")).rejects.toSatisfy(
      (err: unknown) => {
        return (
          err instanceof ApiError &&
          err.status === 422 &&
          err.code === "validation_error" &&
          err.message === "Request validation failed" &&
          Array.isArray(err.details) &&
          err.details.length === 1 &&
          err.details[0].field === "email" &&
          err.details[0].message === "Field required"
        );
      }
    );
  });

  it("throws unknown_error when error response body is non-JSON 502", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError("Unexpected token < in JSON at position 0");
      },
    });

    await expect(apiFetch("/health")).rejects.toSatisfy(
      (err: unknown) => {
        return (
          err instanceof ApiError &&
          err.status === 502 &&
          err.code === "unknown_error" &&
          err.message === "Request failed with status 502"
        );
      }
    );
  });

  it("throws unknown_error when error response is JSON but lacks standard envelope", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ random: "format" }),
    });

    await expect(apiFetch("/health")).rejects.toSatisfy(
      (err: unknown) => {
        return (
          err instanceof ApiError &&
          err.status === 500 &&
          err.code === "unknown_error" &&
          err.message === "Request failed with status 500"
        );
      }
    );
  });

  it("throws network_error with status 0 when fetch rejects", async () => {
    globalThis.fetch = vi
      .fn()
      .mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(apiFetch("/health")).rejects.toSatisfy(
      (err: unknown) => {
        return (
          err instanceof ApiError &&
          err.status === 0 &&
          err.code === "network_error" &&
          err.message === "Network request failed"
        );
      }
    );
  });

  it("injects Authorization: Bearer <token> when token option is provided (T6, S2, FR-6)", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 1, email: "organizer@example.com" }),
    });

    await apiFetch("/api/auth/me", { token: "test-firebase-token-xyz" });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8000/api/auth/me",
      expect.objectContaining({
        headers: expect.any(Headers),
      })
    );

    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    const headers = callArgs[1]?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer test-firebase-token-xyz");
  });

  it("does not inject Authorization header when token is omitted", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });

    await apiFetch("/health");

    const callArgs = vi.mocked(globalThis.fetch).mock.calls[0];
    const headers = callArgs[1]?.headers as Headers;
    expect(headers.has("Authorization")).toBe(false);
  });

  it("uses VITE_API_BASE_URL from environment configuration (Axiom 7)", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.seminar.example/");
    try {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [],
      });

      await apiFetch("/api/events", { token: "env-test-token" });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        "https://api.seminar.example/api/events",
        expect.objectContaining({
          headers: expect.any(Headers),
        })
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
