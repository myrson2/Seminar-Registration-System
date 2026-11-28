export type ApiErrorBody = {
  code: string;
  message: string;
  details?: { field: string; message: string }[];
};

export class ApiError extends Error {
  status: number;
  code: string;
  details?: ApiErrorBody["details"];

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ApiErrorBody["details"]
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function parseApiError(status: number, body: unknown): ApiError {
  if (
    body !== null &&
    typeof body === "object" &&
    "code" in body &&
    typeof (body as Record<string, unknown>).code === "string" &&
    "message" in body &&
    typeof (body as Record<string, unknown>).message === "string"
  ) {
    const errorBody = body as ApiErrorBody;
    return new ApiError(
      status,
      errorBody.code,
      errorBody.message,
      errorBody.details
    );
  }

  return new ApiError(
    status,
    "unknown_error",
    `Request failed with status ${status}`
  );
}

export interface ApiFetchOptions extends RequestInit {
  token?: string;
}

export async function apiFetch<T>(
  path: string,
  options?: ApiFetchOptions
): Promise<T> {
  const rawBaseUrl =
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    "http://localhost:8000";
  const baseUrl = rawBaseUrl.endsWith("/")
    ? rawBaseUrl.slice(0, -1)
    : rawBaseUrl;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const { token, ...init } = options || {};

  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type") && init?.body && typeof init.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(0, "network_error", "Network request failed");
  }

  if (!response.ok) {
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // Non-JSON response
    }

    throw parseApiError(response.status, body);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
