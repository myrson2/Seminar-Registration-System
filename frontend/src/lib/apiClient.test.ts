import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiFetch, ApiError, parseApiError } from './apiClient';

describe('apiClient and error parsing (FR-7, US-3)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('maps { code: "validation_error", message: "Invalid request" } to typed ApiError', () => {
    const errorBody = {
      code: 'validation_error',
      message: 'Invalid request',
    };

    const err = parseApiError(422, errorBody);

    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('validation_error');
    expect(err.message).toBe('Invalid request');
    expect(err.status).toBe(422);
  });

  it('throws typed ApiError when apiFetch receives error response body', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        code: 'validation_error',
        message: 'Invalid request',
      }),
    });

    await expect(apiFetch('/api/test')).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof ApiError &&
        err.code === 'validation_error' &&
        err.message === 'Invalid request' &&
        err.status === 400
      );
    });
  });
});
