"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api";
import { fetchAll, mapArea, mapCompany, mapDepartment, mapPosition, mapUnit, type ApiMaster } from "@/lib/api/master";
import { qk } from "@/lib/query-keys";
import type { Unit } from "@/lib/types";

export interface MasterInput {
  name: string;
  active: boolean;
}
export interface PositionInput extends MasterInput {
  level: string;
}
export interface UnitInput extends MasterInput {
  symbol: string;
  type: Unit["type"];
}

/**
 * Pabrik hook CRUD untuk master sederhana (/master/{resource}).
 * Setelah create/update/delete, SEMUA query 'master' di-invalidate karena
 * karyawan dan struktur membawa nama relasi (perusahaan, area, jabatan, dst.).
 */
function makeMasterHooks<TUi, TInput>(resource: string, map: (m: ApiMaster) => TUi, toBody: (input: TInput) => Record<string, unknown>) {
  const useList = () =>
    useQuery<TUi[], ApiError>({
      queryKey: qk.master(resource),
      queryFn: async () => (await fetchAll<ApiMaster>(`/master/${resource}`)).map(map),
      staleTime: 60_000,
    });

  const useCreate = () => {
    const qc = useQueryClient();
    return useMutation<unknown, ApiError, TInput>({
      mutationFn: (input) => api(`/master/${resource}`, { method: "POST", body: toBody(input) }),
      onSuccess: () => qc.invalidateQueries({ queryKey: ["master"] }),
    });
  };

  const useUpdate = () => {
    const qc = useQueryClient();
    return useMutation<unknown, ApiError, { id: string; input: TInput }>({
      mutationFn: ({ id, input }) => api(`/master/${resource}/${id}`, { method: "PUT", body: toBody(input) }),
      onSuccess: () => qc.invalidateQueries({ queryKey: ["master"] }),
    });
  };

  const useDelete = () => {
    const qc = useQueryClient();
    return useMutation<unknown, ApiError, string>({
      mutationFn: (id) => api(`/master/${resource}/${id}`, { method: "DELETE" }),
      onSuccess: () => qc.invalidateQueries({ queryKey: ["master"] }),
    });
  };

  return { useList, useCreate, useUpdate, useDelete };
}

const masterBody = (i: MasterInput) => ({ name: i.name, is_active: i.active });

export const companyHooks = makeMasterHooks("companies", mapCompany, masterBody);
export const areaHooks = makeMasterHooks("branches", mapArea, masterBody); // "area" = branches di backend
export const departmentHooks = makeMasterHooks("departments", mapDepartment, masterBody);
export const positionHooks = makeMasterHooks<ReturnType<typeof mapPosition>, PositionInput>("positions", mapPosition, (i) => ({ ...masterBody(i), level: i.level || null }));
export const unitHooks = makeMasterHooks<ReturnType<typeof mapUnit>, UnitInput>("units", mapUnit, (i) => ({ ...masterBody(i), symbol: i.symbol || null, type: i.type }));
