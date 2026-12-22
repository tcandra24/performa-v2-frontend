"use client";

import { useQueries, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api";
import { mapGrant, mapLevelLimit, toGrantBody, type ApiCompanySetting, type ApiGrant } from "@/lib/api/grants";
import { fetchAll } from "@/lib/api/master";
import { usePerforma } from "@/context/PerformaContext";
import type { ActionResult } from "@/hooks/use-org";
import { errorMessage } from "@/lib/errors";
import { qk } from "@/lib/query-keys";
import type { Company, CompanyLevelLimit, SpecialAssessmentPermission } from "@/lib/types";

export const NO_GRANTS: SpecialAssessmentPermission[] = [];
const NO_LIMITS: CompanyLevelLimit[] = [];

/** Izin menilai khusus (backend: assessor-grants). Butuh permission org.view. */
export function useAssessorGrants() {
  return useQuery<SpecialAssessmentPermission[], ApiError>({
    queryKey: qk.kpi("assessor-grants"),
    queryFn: async () => (await fetchAll<ApiGrant>("/kpi/assessor-grants")).map(mapGrant),
    staleTime: 30_000,
  });
}

const combineLimits = (results: UseQueryResult<CompanyLevelLimit, Error>[]) => ({
  data: results.flatMap((r) => (r.data ? [r.data] : [])),
  isPending: results.some((r) => r.isPending),
  error: results.find((r) => r.error)?.error ?? null,
});

/** Batas level atasan per perusahaan (backend: default 2 bila belum diatur). */
export function useCompanyLevelLimits(companies: Company[]) {
  const res = useQueries({
    queries: companies.map((c) => ({
      queryKey: qk.kpi("company-kpi-setting", { companyId: c.id }),
      queryFn: async (): Promise<CompanyLevelLimit> => mapLevelLimit((await api<{ data: ApiCompanySetting }>(`/master/companies/${c.id}/kpi-setting`)).data),
      staleTime: 30_000,
    })),
    combine: combineLimits,
  });
  return {
    data: res.data.length ? res.data : NO_LIMITS,
    isPending: res.isPending,
    error: res.error ? errorMessage(res.error) : null,
  };
}

export function useGrantActions() {
  const qc = useQueryClient();
  const { showToast } = usePerforma();
  const refresh = () => qc.invalidateQueries({ queryKey: ["kpi"] });

  const run = async (fn: () => Promise<void>, successMsg: string, fallback: string, variant: "success" | "info" = "success"): Promise<ActionResult> => {
    try {
      await fn();
      await refresh();
      showToast(successMsg, variant);
      return { ok: true };
    } catch (e) {
      const error = errorMessage(e, fallback);
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  const createGrant = (data: Omit<SpecialAssessmentPermission, "id">) =>
    run(() => api("/kpi/assessor-grants", { method: "POST", body: toGrantBody(data) }).then(() => undefined), "Izin menilai khusus berhasil ditambahkan.", "Gagal menambahkan izin menilai.");

  const updateGrant = (id: string, data: Omit<SpecialAssessmentPermission, "id">) =>
    run(() => api(`/kpi/assessor-grants/${id}`, { method: "PUT", body: toGrantBody(data) }).then(() => undefined), "Izin menilai khusus berhasil diperbarui.", "Gagal memperbarui izin menilai.");

  const deleteGrant = (id: string) => run(() => api(`/kpi/assessor-grants/${id}`, { method: "DELETE" }).then(() => undefined), "Izin menilai khusus telah dihapus.", "Izin menilai tidak bisa dihapus.", "info");

  const saveLevelLimit = (companyId: string, companyName: string, maxLevel: number) =>
    run(
      () =>
        api(`/master/companies/${companyId}/kpi-setting`, {
          method: "PUT",
          body: { assessor_levels_up: maxLevel },
        }).then(() => undefined),
      `Batas level atasan ${companyName || "perusahaan"} diperbarui menjadi ${maxLevel} level.`,
      "Gagal menyimpan batas level.",
    );

  return { createGrant, updateGrant, deleteGrant, saveLevelLimit };
}
