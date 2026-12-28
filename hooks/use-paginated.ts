"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api";
import type { Paginated } from "@/lib/api/master";

export type PageParams = Record<string, string | number | boolean | undefined>;

export interface Page<T> {
  rows: T[];
  total: number;
  lastPage: number;
}

/** Satu halaman data dari server. Halaman sebelumnya tetap tampil selagi halaman baru dimuat. */
export function usePaginated<TApi, TUi>(queryKey: readonly unknown[], path: string, params: PageParams, map: (row: TApi) => TUi, options: { enabled?: boolean } = {}) {
  return useQuery<Page<TUi>, ApiError>({
    queryKey,
    queryFn: async () => {
      const res = await api<Paginated<TApi>>(path, { query: params });
      return { rows: res.data.map(map), total: res.meta?.total ?? res.data.length, lastPage: res.meta?.last_page ?? 1 };
    },
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    enabled: options.enabled ?? true,
  });
}

/** Jumlah total data tanpa memuat semuanya (ambil 1 baris, baca meta.total). */
export function useTotal(queryKey: readonly unknown[], path: string, options: { enabled?: boolean } = {}) {
  const q = usePaginated<unknown, unknown>(queryKey, path, { per_page: 1 }, (row) => row, options);
  return q.data?.total;
}
