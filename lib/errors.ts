import { ApiError } from "@/lib/api";

/** Ambil pesan error yang ramah: untuk 422 pakai pesan validasi pertama dari backend. */
export function errorMessage(e: unknown, fallback = "Terjadi kesalahan."): string {
  if (e instanceof ApiError) {
    const first = e.errors ? Object.values(e.errors).flat()[0] : undefined;
    return first ?? e.message ?? fallback;
  }
  return e instanceof Error ? e.message : fallback;
}
