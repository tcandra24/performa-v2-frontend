import { NextRequest, NextResponse } from "next/server";
import { BACKEND_DOWN, COOKIE_NAME, apiBase, clearSessionCookie, isSameOrigin, json } from "@/lib/server/bff";

// hanya header respons ini yang diteruskan ke browser (PDF butuh content-type & disposition)
const FORWARD_RES_HEADERS = ["content-type", "content-disposition"];

async function handler(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  if (!isSameOrigin(req)) {
    return json({ success: false, message: "Origin tidak diizinkan." }, 403);
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return json({ success: false, message: "Unauthenticated." }, 401);

  const { path } = await ctx.params;

  // login/logout punya handler sendiri (mengatur cookie); jangan lewat proxy
  if (path[0] === "auth" && (path[1] === "login" || path[1] === "logout")) {
    return json({ success: false, message: "Not found." }, 404);
  }
  if (path.some((s) => s === "." || s === ".." || s.includes("\\"))) {
    return json({ success: false, message: "Path tidak valid." }, 400);
  }

  const target = `${apiBase()}/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;

  // header dibangun dari nol: Authorization/Cookie dari browser tidak pernah diteruskan
  const headers = new Headers({
    Authorization: `Bearer ${token}`,
    Accept: "application/json, application/pdf;q=0.9, */*;q=0.8",
  });
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);

  let body: ArrayBuffer | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    const buf = await req.arrayBuffer();
    if (buf.byteLength > 0) body = buf;
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return json(BACKEND_DOWN, 502);
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    return json({ success: false, message: "Respons redirect backend tidak didukung." }, 502);
  }

  // token kedaluwarsa/dicabut: hapus cookie agar frontend kembali ke /login
  if (upstream.status === 401) {
    const data = await upstream.json().catch(() => null);
    const res = json(data ?? { success: false, message: "Unauthenticated." }, 401);
    clearSessionCookie(res);
    return res;
  }

  const resHeaders = new Headers({ "Cache-Control": "no-store" });
  for (const h of FORWARD_RES_HEADERS) {
    const v = upstream.headers.get(h);
    if (v) resHeaders.set(h, v);
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers: resHeaders });
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
