import { NextRequest } from "next/server";
import { BACKEND_DOWN, apiBase, isSameOrigin, json, setSessionCookie } from "@/lib/server/bff";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ success: false, message: "Origin tidak diizinkan." }, 403);
  }

  // hanya teruskan field yang dikenal, jangan percaya body mentah dari browser
  const { email, password } = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };

  let upstream: Response;
  try {
    upstream = await fetch(`${apiBase()}/auth/login`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, device_name: "web-bff" }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return json(BACKEND_DOWN, 502);
  }

  const data = await upstream.json().catch(() => null);

  // gagal (422 kredensial salah, 429 throttle, dst.): teruskan apa adanya, tanpa cookie
  if (!upstream.ok) {
    return json(data ?? { success: false, message: "Login gagal." }, upstream.status);
  }
  if (!data?.token) {
    return json({ success: false, message: "Respons backend tidak valid." }, 502);
  }

  // token disimpan di cookie httpOnly, BUKAN dikirim ke browser sebagai JSON
  const res = json({ user: data.user });
  setSessionCookie(res, data.token);
  return res;
}
