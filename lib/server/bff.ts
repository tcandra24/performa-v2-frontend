import { NextRequest, NextResponse } from "next/server";

/** Nama cookie sesi. Berisi token Sanctum; httpOnly sehingga tidak terbaca JavaScript. */
export const COOKIE_NAME = "performa_token";

const MAX_AGE = Number(process.env.SESSION_MAX_AGE ?? 60 * 60 * 8);
const isProd = process.env.NODE_ENV === "production";

export function apiBase(): string {
  const url = process.env.API_URL;
  if (!url) throw new Error("API_URL belum diatur di .env.local");
  return url.replace(/\/+$/, "");
}

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export const BACKEND_DOWN = { success: false, message: "Backend tidak dapat dihubungi." };

/**
 * Lapisan CSRF tambahan di atas SameSite=Lax:
 * request mutasi (POST/PUT/PATCH/DELETE) harus datang dari origin aplikasi sendiri.
 */
export function isSameOrigin(req: NextRequest): boolean {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return true;
  const origin = req.headers.get("origin");
  if (!origin) return false; // fetch() browser selalu menyertakan Origin pada request mutasi

  const pinned = process.env.APP_ORIGIN;
  if (pinned) return origin === pinned;

  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const cookieBase = {
  httpOnly: true,
  secure: isProd,
  sameSite: "lax" as const,
  path: "/",
};

export function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(COOKIE_NAME, token, { ...cookieBase, maxAge: MAX_AGE });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(COOKIE_NAME, "", { ...cookieBase, maxAge: 0 });
}
