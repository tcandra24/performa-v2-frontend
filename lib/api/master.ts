import { api } from "@/lib/api";
import type { Area, Company, Department, Position, Unit } from "@/lib/types";

// ---------- Paginasi ----------
export interface Paginated<T> {
  data: T[];
  meta?: { current_page: number; last_page: number; per_page: number; total: number };
}

const PER_PAGE = 200; // batas maksimum yang diizinkan backend

/** Ambil SEMUA halaman sebuah endpoint daftar (untuk tabel dan dropdown). */
export async function fetchAll<T>(path: string, query: Record<string, string | number | boolean | null | undefined> = {}): Promise<T[]> {
  const first = await api<Paginated<T>>(path, { query: { ...query, per_page: PER_PAGE, page: 1 } });
  const last = first.meta?.last_page ?? 1;
  if (last <= 1) return first.data;

  const rest = await Promise.all(Array.from({ length: last - 1 }, (_, i) => api<Paginated<T>>(path, { query: { ...query, per_page: PER_PAGE, page: i + 2 } })));
  return [...first.data, ...rest.flatMap((r) => r.data)];
}

// ---------- Format tanggal ----------
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2026-12-05T10:00:00.000000Z" -> "05 Des 2026" */
export function formatIsoTimestamp(iso?: string | null): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// ---------- Bentuk respons backend -> tipe frontend ----------
export interface ApiMaster {
  id: string;
  name: string;
  is_active: boolean;
  level?: string | null;
  symbol?: string | null;
  type?: Unit["type"];
  created_at?: string;
  updated_at?: string;
}

const base = (m: ApiMaster) => ({
  id: m.id,
  name: m.name,
  active: m.is_active,
  createdAt: formatIsoTimestamp(m.created_at),
  updatedAt: formatIsoTimestamp(m.updated_at),
});

export const mapCompany = (m: ApiMaster): Company => base(m);
export const mapArea = (m: ApiMaster): Area => base(m);
export const mapDepartment = (m: ApiMaster): Department => base(m);
export const mapPosition = (m: ApiMaster): Position => ({ ...base(m), level: m.level ?? "" });
export const mapUnit = (m: ApiMaster): Unit => ({
  ...base(m),
  symbol: m.symbol ?? "",
  type: m.type ?? "unit_direct",
});
