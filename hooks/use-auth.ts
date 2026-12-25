"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { authApi, type ApiUser } from "@/lib/api/auth";
import { qk } from "@/lib/query-keys";
import { resetSession } from "@/lib/session";

export function useAuth() {
  // Cookie httpOnly tidak bisa dibaca JS, jadi status login ditentukan oleh /auth/me:
  // 200 = login, 401 = belum login (dikembalikan sebagai null, bukan error).
  const query = useQuery<ApiUser | null, ApiError>({
    queryKey: qk.me,
    queryFn: async () => {
      try {
        return (await authApi.me()).data;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  return {
    user: query.data ?? null,
    ready: !query.isPending,
  };
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation<{ user: ApiUser }, ApiError, { login: string; password: string }>({
    mutationFn: ({ login, password }) => authApi.login(login.trim(), password),
    onSuccess: ({ user }) => {
      qc.setQueryData(qk.me, user); // cookie sudah di-set server; cache langsung terisi
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => authApi.logout(),
    // sukses atau gagal, sesi lokal tetap dibersihkan
    onSettled: () => resetSession(qc),
  });
}
