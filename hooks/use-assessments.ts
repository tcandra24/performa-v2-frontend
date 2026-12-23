"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { apiOfStatus, mapAssessable, mapAssessmentItem, type ApiAssessable, type ApiAssessmentItem, type AssessableEmployee } from "@/lib/api/assessments";
import { fetchAll } from "@/lib/api/master";
import type { ApiApproval } from "@/lib/api/approvers";
import { toServerValue } from "@/lib/score-preview";
import { usePerforma } from "@/context/PerformaContext";
import type { ActionResult } from "@/hooks/use-org";
import { errorMessage } from "@/lib/errors";
import { qk } from "@/lib/query-keys";
import type { ApprovalStep, Assessment, AssessmentIndicatorScore, AssessmentStatus } from "@/lib/types";

export const NO_ASSESSMENTS: Assessment[] = [];
const NO_ASSESSABLE: AssessableEmployee[] = [];

export interface AssessmentFilters {
  month?: number;
  year?: number;
  status?: AssessmentStatus;
  employeeId?: string;
  /** Cari nama karyawan (diproses server). */
  search?: string;
}

/** Daftar penilaian; backend sudah membatasi sesuai hak akses pengguna. */
export function useAssessments(filters: AssessmentFilters = {}, options: { enabled?: boolean } = {}) {
  return useQuery<Assessment[], ApiError>({
    queryKey: qk.kpi("assessments", filters),
    queryFn: async () =>
      (
        await fetchAll<ApiAssessmentItem>("/kpi/assessments", {
          month: filters.month,
          year: filters.year,
          status: filters.status ? apiOfStatus(filters.status) : undefined,
          employee_id: filters.employeeId,
          search: filters.search || undefined,
        })
      ).map(mapAssessmentItem),
    staleTime: 15_000,
    enabled: options.enabled ?? true,
  });
}

/** Karyawan yang boleh dinilai pengguna ini (hierarki atasan + izin khusus). */
export function useAssessableEmployees(options: { enabled?: boolean } = {}) {
  const q = useQuery<AssessableEmployee[], ApiError>({
    queryKey: qk.kpi("assessable-employees"),
    queryFn: async () => (await fetchAll<ApiAssessable>("/kpi/assessable-employees")).map(mapAssessable),
    staleTime: 60_000,
    enabled: options.enabled ?? true,
  });
  return { ...q, data: q.data ?? NO_ASSESSABLE };
}

/** Satu penilaian lengkap (butir, aturan skor, alur persetujuan, riwayat). */
export function useAssessment(id: string | undefined) {
  const q = useQuery<Assessment, ApiError>({
    queryKey: qk.kpi("assessment", { id }),
    queryFn: async () => mapAssessmentItem((await api<{ data: ApiAssessmentItem }>(`/kpi/assessments/${id}`)).data),
    enabled: !!id,
    staleTime: 10_000,
  });
  return { ...q, notFound: q.error instanceof ApiError && q.error.status === 404 };
}

/** Penilaian yang sedang menunggu giliran pengguna ini. */
export function usePendingApprovals(options: { enabled?: boolean; poll?: boolean } = {}) {
  return useQuery<Assessment[], ApiError>({
    queryKey: qk.kpi("pending-approvals"),
    queryFn: async () => (await api<{ data: ApiAssessmentItem[] }>("/kpi/approvals/pending")).data.map(mapAssessmentItem),
    staleTime: 10_000,
    enabled: options.enabled ?? true,
    refetchInterval: options.poll ? 60_000 : false, // antrean/lencana disegarkan tiap menit
  });
}

/**
 * Pratinjau jalur persetujuan untuk draft (dari pengaturan approver perusahaan+area).
 * Hanya tersedia bagi akun dengan akses kpi.view; bila ditolak, pratinjau dilewati.
 */
export function useApprovalPreview(companyId: string | undefined, branchId: string | undefined, enabled: boolean) {
  return useQuery<ApprovalStep[], ApiError>({
    queryKey: qk.kpi("approval-preview", { companyId, branchId }),
    queryFn: async () =>
      (
        await api<{ data: ApiApproval[] }>("/kpi/approval-settings", {
          query: { company_id: companyId, branch_id: branchId },
        })
      ).data
        .sort((a, b) => a.level - b.level)
        .map((r) => ({
          level: r.level as ApprovalStep["level"],
          approverId: r.user_id,
          approverName: r.user?.name ?? "",
          status: "belum_giliran" as const,
        })),
    enabled: enabled && !!companyId && !!branchId,
    retry: false,
    staleTime: 30_000,
  });
}

/** Pesan galat ramah: kesalahan nilai ditautkan ke nama butirnya (mis. "Ketepatan: Tidak ada aturan skor..."). */
function describeError(e: unknown, indicators: AssessmentIndicatorScore[] = []): string {
  if (e instanceof ApiError && e.errors) {
    const lines = Object.entries(e.errors).flatMap(([key, messages]) => {
      const m = key.match(/^details\.(\d+)\./);
      const name = m ? indicators[Number(m[1])]?.name : undefined;
      return messages.map((msg) => (name ? `${name}: ${msg}` : msg));
    });
    if (lines.length) return lines.slice(0, 3).join(" ");
  }
  return errorMessage(e);
}

export type CreateAssessmentResult = { ok: true; id: string } | { ok: false; error: string };

export function useAssessmentActions() {
  const qc = useQueryClient();
  const { showToast } = usePerforma();
  const refresh = () => qc.invalidateQueries({ queryKey: ["kpi"] });

  /** Error (409 duplikat, 422 belum ada indikator aktif, dst.) dikembalikan untuk tampil di drawer. */
  const createAssessment = async (input: { employeeId: string; employeeName: string; month: number; year: number; note: string }): Promise<CreateAssessmentResult> => {
    try {
      const res = await api<{ data: { id: string } }>("/kpi/assessments", {
        method: "POST",
        body: {
          employee_id: input.employeeId,
          month: input.month,
          year: input.year,
          note: input.note.trim() || null,
        },
      });
      await refresh();
      showToast(`Draft penilaian ${input.employeeName} berhasil dibuat.`);
      return { ok: true, id: res.data.id };
    } catch (e) {
      return { ok: false, error: errorMessage(e, "Gagal membuat penilaian.") };
    }
  };

  const deleteAssessment = async (assessmentId: string): Promise<ActionResult> => {
    try {
      await api(`/kpi/assessments/${assessmentId}`, { method: "DELETE" });
      await refresh();
      showToast("Draft penilaian telah dihapus.");
      return { ok: true };
    } catch (e) {
      const error = errorMessage(e, "Penilaian tidak bisa dihapus.");
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  const detailsBody = (indicators: AssessmentIndicatorScore[]) => indicators.map((i) => ({ indicator_detail_id: i.indicatorId, value: toServerValue(i.realization) }));

  /** Simpan nilai & catatan. Server menghitung skor; satu nilai tanpa aturan skor yang cocok menolak seluruh simpan. */
  const saveAssessment = async (assessmentId: string, indicators: AssessmentIndicatorScore[], note: string, silent = false): Promise<ActionResult> => {
    try {
      await api(`/kpi/assessments/${assessmentId}`, {
        method: "PATCH",
        body: { note: note.trim() || null, details: detailsBody(indicators) },
      });
      await refresh();
      if (!silent) showToast("Draft penilaian berhasil disimpan.");
      return { ok: true };
    } catch (e) {
      const error = describeError(e, indicators);
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  /** Simpan lalu ajukan. Penilaian yang ditolak diajukan ulang sebagai revisi baru. */
  const submitAssessment = async (assessmentId: string, indicators: AssessmentIndicatorScore[], note: string): Promise<ActionResult> => {
    const saved = await saveAssessment(assessmentId, indicators, note, true);
    if (!saved.ok) return saved;
    try {
      await api(`/kpi/assessments/${assessmentId}/submit`, { method: "POST" });
      await refresh();
      showToast("Penilaian berhasil diajukan ke jalur persetujuan.");
      return { ok: true };
    } catch (e) {
      const error = describeError(e, indicators); // mis. setting approver belum ada
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  const approveAssessment = async (assessmentId: string, note: string): Promise<ActionResult> => {
    try {
      await api(`/kpi/assessments/${assessmentId}/approve`, {
        method: "POST",
        body: { note: note.trim() || null },
      });
      await refresh();
      showToast("Penilaian berhasil disetujui.");
      return { ok: true };
    } catch (e) {
      const error = errorMessage(e, "Gagal menyetujui penilaian.");
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  const rejectAssessment = async (assessmentId: string, reason: string): Promise<ActionResult> => {
    try {
      await api(`/kpi/assessments/${assessmentId}/reject`, {
        method: "POST",
        body: { note: reason.trim() },
      });
      await refresh();
      showToast("Penilaian dikembalikan untuk revisi.", "info");
      return { ok: true };
    } catch (e) {
      const error = errorMessage(e, "Gagal menolak penilaian.");
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  return {
    createAssessment,
    deleteAssessment,
    saveAssessment,
    submitAssessment,
    approveAssessment,
    rejectAssessment,
  };
}

/** Unduh PDF penilaian yang sudah disetujui. Cookie sesi ikut terkirim otomatis (same-origin). */
export function assessmentPdfUrl(assessmentId: string): string {
  return `/api/proxy/kpi/assessments/${assessmentId}/pdf`;
}
