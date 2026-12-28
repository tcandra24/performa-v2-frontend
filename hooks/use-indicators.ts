"use client";

import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { buildTemplates, mapDetail, toDetailBody, toScoresBody, type ApiIndicator, type DetailInput } from "@/lib/api/indicators";
import { fetchAll } from "@/lib/api/master";
import { usePerforma } from "@/context/PerformaContext";
import { areaHooks, companyHooks, departmentHooks, positionHooks, unitHooks } from "@/hooks/use-master";
import type { ActionResult } from "@/hooks/use-org";
import { errorMessage } from "@/lib/errors";
import { qk } from "@/lib/query-keys";
import type { Area, Company, Department, KpiTemplate, Position, ScoreRule, Unit } from "@/lib/types";

export const NO_TEMPLATES: KpiTemplate[] = [];
const NO_COMPANIES: Company[] = [];
const NO_AREAS: Area[] = [];
const NO_DEPARTMENTS: Department[] = [];
const NO_POSITIONS: Position[] = [];
const NO_UNITS: Unit[] = [];

export type IndicatorResult = { ok: true; id: string } | { ok: false; error: string; problems?: string[] };

/** Semua indikator (semua versi) dengan bentuk KpiTemplate; butir dimuat di halaman detail. */
export function useIndicatorTemplates(options: { enabled?: boolean } = {}) {
  return useQuery<KpiTemplate[], ApiError>({
    queryKey: qk.kpi("indicators"),
    queryFn: async () => buildTemplates(await fetchAll<ApiIndicator>("/kpi/indicators")),
    staleTime: 30_000,
    enabled: options.enabled ?? true,
  });
}

/**
 * Satu indikator LENGKAP (butir + aturan skor). Metadata versi diambil dari daftar,
 * butir dari GET /kpi/indicators/{id}.
 */
export function useIndicatorTemplate(id: string | undefined) {
  // hanya versi-versi dari indikator ini, bukan seluruh indikator
  const listQ = useQuery<KpiTemplate[], ApiError>({
    queryKey: qk.kpi("indicator-chain", { id }),
    queryFn: async () => buildTemplates((await api<{ data: ApiIndicator[] }>("/kpi/indicators", { query: { chain_of: id, per_page: 200 } })).data),
    enabled: !!id,
    staleTime: 15_000,
  });
  const detailQ = useQuery<ApiIndicator, ApiError>({
    queryKey: qk.kpi("indicator", { id }),
    queryFn: async () => (await api<{ data: ApiIndicator }>(`/kpi/indicators/${id}`)).data,
    enabled: !!id,
    staleTime: 15_000,
  });

  const template = useMemo<KpiTemplate | undefined>(() => {
    const base = listQ.data?.find((t) => t.id === id);
    if (!base || !detailQ.data) return undefined;
    const items = (detailQ.data.details ?? []).map(mapDetail);
    return {
      ...base,
      items,
      itemCount: items.length,
      totalWeight: items.reduce((sum, i) => sum + i.weight, 0),
    };
  }, [listQ.data, detailQ.data, id]);

  const error = detailQ.error ?? listQ.error ?? null;
  return {
    template,
    templates: listQ.data ?? NO_TEMPLATES,
    isPending: listQ.isPending || detailQ.isPending,
    notFound: detailQ.error instanceof ApiError && detailQ.error.status === 404,
    error: error ? errorMessage(error) : null,
  };
}

/** Opsi dropdown (perusahaan, area, departemen, jabatan, satuan) dari master. */
export function useIndicatorLookups() {
  return {
    companies: companyHooks.useList().data ?? NO_COMPANIES,
    areas: areaHooks.useList().data ?? NO_AREAS,
    departments: departmentHooks.useList().data ?? NO_DEPARTMENTS,
    positions: positionHooks.useList().data ?? NO_POSITIONS,
    units: unitHooks.useList().data ?? NO_UNITS,
  };
}

/** Semua pesan masalah dari 422 (mis. alasan indikator belum bisa diaktifkan). */
function problemsOf(e: unknown): string[] {
  if (e instanceof ApiError && e.errors) return Object.values(e.errors).flat();
  return [errorMessage(e)];
}

export function useIndicatorActions() {
  const qc = useQueryClient();
  const { showToast } = usePerforma();
  const refresh = () => qc.invalidateQueries({ queryKey: ["kpi"] });

  const createIndicator = async (input: { name: string; companyId: string; areaId: string; departmentId: string; positionId: string }): Promise<IndicatorResult> => {
    try {
      const res = await api<{ data: { id: string; name: string } }>("/kpi/indicators", {
        method: "POST",
        body: {
          name: input.name.trim(),
          company_id: input.companyId,
          branch_id: input.areaId,
          department_id: input.departmentId,
          position_id: input.positionId,
        },
      });
      await refresh();
      showToast(`Indikator "${res.data.name}" berhasil dibuat.`);
      return { ok: true, id: res.data.id };
    } catch (e) {
      return { ok: false, error: errorMessage(e, "Gagal membuat indikator.") };
    }
  };

  const createNewVersion = async (indicatorId: string): Promise<IndicatorResult> => {
    try {
      const res = await api<{ data: { id: string; name: string } }>(`/kpi/indicators/${indicatorId}/new-version`, { method: "POST" });
      await refresh();
      showToast(`Versi baru untuk "${res.data.name}" berhasil dibuat.`);
      return { ok: true, id: res.data.id };
    } catch (e) {
      const error = errorMessage(e, "Gagal membuat versi baru.");
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  const activateIndicator = async (indicatorId: string): Promise<IndicatorResult> => {
    try {
      await api(`/kpi/indicators/${indicatorId}/activate`, { method: "POST" });
      await refresh();
      showToast("Indikator KPI berhasil diaktifkan.");
      return { ok: true, id: indicatorId };
    } catch (e) {
      const problems = problemsOf(e); // mis. "Total bobot harus 100 (saat ini 80)."
      showToast(problems.join(" "), "error");
      return { ok: false, error: problems[0] ?? "Gagal mengaktifkan indikator.", problems };
    }
  };

  const deactivateIndicator = async (indicatorId: string): Promise<IndicatorResult> => {
    try {
      await api(`/kpi/indicators/${indicatorId}/deactivate`, { method: "POST" });
      await refresh();
      showToast("Indikator KPI dinonaktifkan.", "info");
      return { ok: true, id: indicatorId };
    } catch (e) {
      const error = errorMessage(e, "Gagal menonaktifkan indikator.");
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  const deleteIndicator = async (indicatorId: string): Promise<IndicatorResult> => {
    try {
      await api(`/kpi/indicators/${indicatorId}`, { method: "DELETE" });
      await refresh();
      showToast("Indikator KPI telah dihapus.");
      return { ok: true, id: indicatorId };
    } catch (e) {
      const error = errorMessage(e, "Indikator tidak bisa dihapus."); // mis. sudah terkunci
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  const failed = (e: unknown, fallback: string): ActionResult => {
    const error = errorMessage(e, fallback);
    showToast(error, "error");
    return { ok: false, error };
  };

  const updateIndicator = async (indicatorId: string, input: { name: string; companyId: string; areaId: string; departmentId: string; positionId: string }): Promise<ActionResult> => {
    try {
      await api(`/kpi/indicators/${indicatorId}`, {
        method: "PATCH",
        body: {
          name: input.name.trim(),
          company_id: input.companyId,
          branch_id: input.areaId,
          department_id: input.departmentId,
          position_id: input.positionId,
        },
      });
      await refresh();
      showToast("Informasi indikator berhasil diperbarui.");
      return { ok: true };
    } catch (e) {
      return failed(e, "Gagal memperbarui indikator."); // mis. indikator terkunci
    }
  };

  /** Tambah (detailId null) atau ubah satu butir. */
  const saveDetail = async (indicatorId: string, detailId: string | null, input: DetailInput): Promise<ActionResult> => {
    try {
      await api(detailId ? `/kpi/indicator-details/${detailId}` : `/kpi/indicators/${indicatorId}/details`, {
        method: detailId ? "PATCH" : "POST",
        body: toDetailBody(input),
      });
      await refresh();
      showToast(detailId ? `Butir "${input.name.trim()}" berhasil diperbarui.` : `Butir "${input.name.trim()}" berhasil ditambahkan.`);
      return { ok: true };
    } catch (e) {
      return failed(e, "Gagal menyimpan butir."); // mis. total bobot melebihi 100
    }
  };

  const deleteDetail = async (detailId: string): Promise<ActionResult> => {
    try {
      await api(`/kpi/indicator-details/${detailId}`, { method: "DELETE" });
      await refresh();
      showToast("Butir indikator dihapus.");
      return { ok: true };
    } catch (e) {
      return failed(e, "Butir tidak bisa dihapus.");
    }
  };

  /** Simpan seluruh aturan skor satu butir (menggantikan yang lama). Error ditampilkan di drawer. */
  const saveScores = async (detailId: string, rules: ScoreRule[], yesNo: boolean): Promise<ActionResult> => {
    const body = toScoresBody(rules, yesNo);
    if (!body.ok) return { ok: false, error: body.error };
    try {
      await api(`/kpi/indicator-details/${detailId}/scores`, {
        method: "PUT",
        body: { scores: body.scores },
      });
      await refresh();
      showToast("Aturan skor berhasil disimpan.");
      return { ok: true };
    } catch (e) {
      return { ok: false, error: errorMessage(e, "Gagal menyimpan aturan skor.") };
    }
  };

  return {
    createIndicator,
    createNewVersion,
    activateIndicator,
    deactivateIndicator,
    deleteIndicator,
    updateIndicator,
    saveDetail,
    deleteDetail,
    saveScores,
  };
}
