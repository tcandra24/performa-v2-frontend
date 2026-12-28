"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api";
import type { ApiProfile, ApiSession, PasswordInput } from "@/lib/api/profile";

export const useProfile = () =>
  useQuery<ApiProfile, ApiError>({
    queryKey: ["auth", "profile"],
    queryFn: async () => (await api<{ data: ApiProfile }>("/auth/profile")).data,
  });

export const useSessions = (enabled: boolean) =>
  useQuery<ApiSession[], ApiError>({
    queryKey: ["auth", "sessions"],
    queryFn: async () => (await api<{ data: ApiSession[] }>("/auth/sessions")).data,
    enabled,
  });

export function useAccountActions() {
  const qc = useQueryClient();
  const onSuccess = () => qc.invalidateQueries({ queryKey: ["auth", "sessions"] });

  const changePassword = useMutation<unknown, ApiError, PasswordInput>({
    mutationFn: (body) => api("/auth/password", { method: "PUT", body }),
    onSuccess,
  });
  const logoutOthers = useMutation<unknown, ApiError, void>({
    mutationFn: () => api("/auth/sessions/others", { method: "DELETE" }),
    onSuccess,
  });

  return { changePassword, logoutOthers };
}
