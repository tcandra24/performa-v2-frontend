import { NextRequest } from "next/server";
import { COOKIE_NAME, apiBase, clearSessionCookie, isSameOrigin, json } from "@/lib/server/bff";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ success: false, message: "Origin tidak diizinkan." }, 403);
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (token) {
    // best effort: cabut token di Laravel; kegagalan jaringan tidak boleh menahan logout
    await fetch(`${apiBase()}/auth/logout`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
  }

  const res = json({ success: true });
  clearSessionCookie(res);
  return res;
}
