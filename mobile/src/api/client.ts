import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";

const base = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");

export function publicAssetUrl(path: string) {
  return base.replace(/\/api\/v1$/, "") + path;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
  }
}

function apiUrl(path: string) {
  if (!base)
    throw new Error(
      "Set EXPO_PUBLIC_API_URL in the mobile environment to connect to Travide.",
    );
  return `${base}${path}`;
}

type ApiResponse = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

async function connection<T>(
  fetchRequest: (signal: AbortSignal) => Promise<T>,
  timeout: number,
  cancel?: AbortSignal,
) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (cancel?.aborted) abort();
  else cancel?.addEventListener("abort", abort, { once: true });
  const deadline = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetchRequest(controller.signal);
  } catch (error) {
    if (cancel?.aborted) throw error;
    if (error instanceof ApiError && !controller.signal.aborted) throw error;
    throw new Error(
      "Couldn't reach Travide. Check the server address and your connection.",
    );
  } finally {
    clearTimeout(deadline);
    cancel?.removeEventListener("abort", abort);
  }
}

async function read<T>(response: ApiResponse): Promise<T> {
  if (response.status === 204) return undefined as T;
  const result = (await response.json().catch(() => undefined)) as
    | {
        detail?: string;
        code?: string;
        errors?: { field: string; message: string }[];
      }
    | undefined;
  if (!response.ok) {
    const messages = result?.errors?.map((error) =>
      error.message.replace(/^Value error, /, ""),
    );
    throw new ApiError(
      response.status,
      messages?.join(" ") || result?.detail || "Try again in a moment.",
      result?.code,
    );
  }
  if (!result || typeof result !== "object") {
    throw new ApiError(
      502,
      "Travide returned an invalid response. Please try again.",
      "invalid_response",
    );
  }
  return result as T;
}

export async function request<T>(
  path: string,
  options: {
    token?: string;
    method?: string;
    body?: unknown;
    signal?: AbortSignal;
  } = {},
) {
  const url = apiUrl(path);
  const headers = new Headers({ Accept: "application/json" });
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  if (options.body !== undefined)
    headers.set("Content-Type", "application/json");
  return connection(
    async (signal) =>
      read<T>(
        await fetch(url, {
          method: options.method,
          headers,
          body:
            options.body === undefined
              ? undefined
              : JSON.stringify(options.body),
          signal,
        }),
      ),
    15_000,
    options.signal,
  );
}

export async function uploadTerminalPhoto(
  uri: string,
  token: string,
): Promise<{ id: string; size_bytes: number }> {
  const photo = new File(uri);
  if (photo.size > 3_000_000)
    throw new Error("Use a photo no larger than 3 MB.");
  const url = apiUrl("/terminal-photos");
  return connection(
    async (signal) =>
      read<{ id: string; size_bytes: number }>(
        await expoFetch(url, {
          method: "POST",
          body: photo,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "image/jpeg",
          },
          signal,
        }),
      ),
    30_000,
  );
}
