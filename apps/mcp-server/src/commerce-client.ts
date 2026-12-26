
const COMMERCE_API_URL =
  process.env.COMMERCE_API_URL ?? "http://localhost:4000";

export class CommerceApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "CommerceApiError";
  }
}

export async function commerceRequest<T>(
  path: string,
  token: string,
  method: "GET" | "POST" = "GET",
  body?: unknown
): Promise<T> {
  const response = await fetch(
    `${COMMERCE_API_URL}${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
      },
      ...(body !== undefined
        ? { body: JSON.stringify(body) }
        : {}),
    }
  );

  const responseText = await response.text();

  let data: unknown;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new CommerceApiError(
      "Commerce API returned an invalid response",
      response.status
    );
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `Commerce API request failed (${response.status})`;

    throw new CommerceApiError(message, response.status);
  }

  return data as T;
}
