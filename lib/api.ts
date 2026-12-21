/**
 * Klien HTTP sisi browser.
 * - api()    -> /api/proxy/*  : diteruskan Next ke Laravel, token disisipkan dari cookie httpOnly
 * - bffApi() -> /api/*        : handler Next sendiri (login/logout yang mengatur cookie)
 * Token TIDAK PERNAH ada di JavaScript; browser hanya mengirim cookie otomatis (same-origin).
 */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: string;
  body?: unknown;
  query?: Query;
  /** true = jangan picu event 'auth:unauthorized' saat 401 (dipakai /auth/me, login, logout) */
  silent401?: boolean;
}

async function request<T>(base: string, path: string, opts: RequestOptions): Promise<T> {
  const qs = new URLSearchParams();
  Object.entries(opts.query ?? {}).forEach(([k, v]) => {
    if (v != null && v !== "") qs.set(k, String(v));
  });
  const qsString = qs.toString();
  const url = `${base}${path}${qsString ? `?${qsString}` : ""}`;

  const hasBody = opts.body !== undefined;

  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? "GET",
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(hasBody && { "Content-Type": "application/json" }),
      },
      body: hasBody ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError("Tidak dapat terhubung ke server.", 0);
  }

  const json = await res.json().catch(() => null);

  if (res.status === 401 && !opts.silent401 && typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:unauthorized"));
  }
  if (!res.ok) {
    throw new ApiError(json?.message ?? "Terjadi kesalahan.", res.status, json?.errors);
  }
  return json as T;
}

export const api = <T = any>(path: string, opts: RequestOptions = {}) => request<T>("/api/proxy", path, opts);

export const bffApi = <T = any>(path: string, opts: RequestOptions = {}) => request<T>("/api", path, opts);
