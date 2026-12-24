"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api";
import { fetchAll } from "@/lib/api/master";
import { mapPermission, mapRole, mapUser, toRoleBody, toUserBody, type AccessPermission, type ApiPermission, type ApiRole, type ApiSystemUser, type AppRole, type RoleInput, type SystemUser, type UserInput } from "@/lib/api/users";
import { qk } from "@/lib/query-keys";

export const useUsers = (options: { enabled?: boolean } = {}) =>
  useQuery<SystemUser[], ApiError>({
    enabled: options.enabled ?? true,
    queryKey: qk.setting("users"),
    queryFn: async () => (await fetchAll<ApiSystemUser>("/setting/users")).map(mapUser),
  });

export const useRoles = () =>
  useQuery<AppRole[], ApiError>({
    queryKey: qk.setting("roles"),
    queryFn: async () => (await fetchAll<ApiRole>("/setting/roles")).map(mapRole),
    staleTime: 60_000,
  });

export const usePermissions = () =>
  useQuery<AccessPermission[], ApiError>({
    queryKey: qk.setting("permissions"),
    queryFn: async () => (await fetchAll<ApiPermission>("/setting/permissions")).map(mapPermission),
    staleTime: 60_000,
  });

export function useUserActions() {
  const qc = useQueryClient();
  // hak akses akun sendiri bisa ikut berubah, jadi /auth/me juga disegarkan
  const onSuccess = () => Promise.all([qc.invalidateQueries({ queryKey: ["setting"] }), qc.invalidateQueries({ queryKey: qk.me })]);

  const create = useMutation<unknown, ApiError, UserInput>({
    mutationFn: (input) => api("/setting/users", { method: "POST", body: toUserBody(input) }),
    onSuccess,
  });
  const update = useMutation<unknown, ApiError, { id: string; input: UserInput }>({
    mutationFn: ({ id, input }) => api(`/setting/users/${id}`, { method: "PUT", body: toUserBody(input) }),
    onSuccess,
  });
  const remove = useMutation<unknown, ApiError, string>({
    mutationFn: (id) => api(`/setting/users/${id}`, { method: "DELETE" }),
    onSuccess,
  });

  return { create, update, remove };
}

export function useRoleActions() {
  const qc = useQueryClient();
  // onSettled: saat simpan matriks gagal sebagian, data tetap disegarkan
  const onSettled = () => Promise.all([qc.invalidateQueries({ queryKey: ["setting"] }), qc.invalidateQueries({ queryKey: qk.me })]);

  const create = useMutation<unknown, ApiError, RoleInput>({
    mutationFn: (input) => api("/setting/roles", { method: "POST", body: toRoleBody(input) }),
    onSettled,
  });
  const update = useMutation<unknown, ApiError, { id: string; input: RoleInput }>({
    mutationFn: ({ id, input }) => api(`/setting/roles/${id}`, { method: "PUT", body: toRoleBody(input) }),
    onSettled,
  });
  const remove = useMutation<unknown, ApiError, string>({
    mutationFn: (id) => api(`/setting/roles/${id}`, { method: "DELETE" }),
    onSettled,
  });

  return { create, update, remove };
}

export function usePermissionActions() {
  const qc = useQueryClient();
  const onSuccess = () => Promise.all([qc.invalidateQueries({ queryKey: ["setting"] }), qc.invalidateQueries({ queryKey: qk.me })]);

  const create = useMutation<unknown, ApiError, string>({
    mutationFn: (name) => api("/setting/permissions", { method: "POST", body: { name } }),
    onSuccess,
  });
  const update = useMutation<unknown, ApiError, { id: string; name: string }>({
    mutationFn: ({ id, name }) => api(`/setting/permissions/${id}`, { method: "PUT", body: { name } }),
    onSuccess,
  });
  const remove = useMutation<unknown, ApiError, string>({
    mutationFn: (id) => api(`/setting/permissions/${id}`, { method: "DELETE" }),
    onSuccess,
  });

  return { create, update, remove };
}
