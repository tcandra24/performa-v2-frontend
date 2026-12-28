/** Nomor halaman yang ditampilkan: maksimal 5, mengikuti halaman aktif. */
export function pageWindow(current: number, last: number, size = 5): number[] {
  const count = Math.min(size, last);
  const start = Math.max(1, Math.min(current - Math.floor(size / 2), last - count + 1));
  return Array.from({ length: count }, (_, i) => start + i);
}
