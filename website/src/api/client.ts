export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  const response = await fetch(path, { ...init, headers, cache: "no-store" });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const fields: Record<string, string> = {};
    if (Array.isArray(problem?.errors))
      for (const issue of problem.errors)
        if (
          typeof issue.field === "string" &&
          typeof issue.message === "string"
        )
          fields[issue.field.replace(/^body\./, "")] = issue.message.replace(
            /^Value error, /,
            "",
          );
    const message = Object.entries(fields)
      .map(([field, message]) => `${field.replaceAll("_", " ")}: ${message}`)
      .join(". ");
    throw new ApiError(
      response.status,
      message || problem?.detail || "Try again in a moment.",
      fields,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
