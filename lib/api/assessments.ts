import { avatarToneOf, initialsOf } from "@/lib/api/org";
import { formatIsoTimestamp, type ApiMaster } from "@/lib/api/master";
import { mapDetail, type ApiIndicator } from "@/lib/api/indicators";
import type { ApprovalStep, ApprovalStepStatus, Assessment, AssessmentIndicatorScore, AssessmentStatus, Employee, RevisionLog } from "@/lib/types";

// ---------- Periode ----------
export const MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const monthNumber = (name: string): number => MONTH_NAMES.indexOf(name) + 1;
export const monthName = (n: number): string => MONTH_NAMES[n - 1] ?? "";

// ---------- Status: backend <-> frontend ----------
export type ApiStatus = "draft" | "waiting" | "approved" | "rejected";

const STATUS_OF_API: Record<ApiStatus, AssessmentStatus> = {
  draft: "draft",
  waiting: "menunggu",
  approved: "disetujui",
  rejected: "ditolak",
};
const API_OF_STATUS: Record<AssessmentStatus, ApiStatus> = {
  draft: "draft",
  menunggu: "waiting",
  disetujui: "approved",
  ditolak: "rejected",
};
export const statusOfApi = (s: ApiStatus): AssessmentStatus => STATUS_OF_API[s] ?? "draft";
export const apiOfStatus = (s: AssessmentStatus): ApiStatus => API_OF_STATUS[s];
export const isAssessmentStatus = (v: string): v is AssessmentStatus => v in API_OF_STATUS;

// ---------- Respons daftar penilaian ----------
export interface ApiAssessmentItem {
  id: string;
  employee_id: string;
  indicator_id: string;
  month: number;
  year: number;
  total: number;
  note: string | null;
  status: ApiStatus;
  revision: number;
  is_editable: boolean;
  can_download_pdf: boolean;
  employee?: { id: string; name: string };
  branch?: ApiMaster;
  department?: ApiMaster;
  position?: ApiMaster;
  company?: ApiMaster;
  assessed_by?: { id: string; name: string } | null;
  details_count?: number;
  updated_at?: string;
  submitted_at?: string | null;
  approved_at?: string | null;
  // dimuat pada daftar (approvals) dan detail (semua)
  approvals?: ApiApprovalRow[];
  awaiting?: { level: number; user: { id: string | null; name: string | null } } | null;
  can_approve?: boolean;
  indicator?: ApiIndicator;
  details?: ApiAssessmentDetail[];
}

export interface ApiApprovalRow {
  id: string;
  revision: number;
  level: number;
  status: ApiStatus;
  note: string | null;
  acted_at: string | null;
  user?: { id: string; name: string };
}

export interface ApiAssessmentDetail {
  id: string;
  indicator_detail_id: string;
  value: number | string;
  target: number | string;
  weight: number | string;
  achievement: number | string | null;
  score_level: number | null;
  weighted_score: number | string;
}

/** Karyawan dari snapshot penempatan pada penilaian (tidak butuh akses ke master karyawan). */
function employeeOf(a: ApiAssessmentItem): Employee {
  const name = a.employee?.name ?? "";
  return {
    id: a.employee_id,
    nik: "",
    name,
    initials: initialsOf(name),
    email: "",
    // tidak ikut di snapshot penilaian, sama seperti nik dan email
    employmentType: "" as Employee["employmentType"],
    positionId: a.position?.id ?? "",
    positionName: a.position?.level || a.position?.name || "",
    departmentId: a.department?.id ?? "",
    departmentName: a.department?.name ?? "",
    areaId: a.branch?.id ?? "",
    areaName: a.branch?.name ?? "",
    companyId: a.company?.id ?? "",
    managerId: null,
    avatarTone: avatarToneOf(a.employee_id),
    active: true,
  };
}

// ---------- Waktu ----------
/** "2026-12-05T10:30:00Z" -> "05 Des 2026, 10.30" */
export function formatIsoDateTime(iso?: string | null): string | undefined {
  const date = formatIsoTimestamp(iso);
  if (!date || !iso) return undefined;
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${date}, ${hh}.${mm}`;
}

// ---------- Alur persetujuan, riwayat, dan butir ----------
function buildFlow(a: ApiAssessmentItem): ApprovalStep[] {
  const rows = (a.approvals ?? []).filter((r) => r.revision === a.revision).sort((x, y) => x.level - y.level);

  let waitingSeen = false;
  return rows.map((r) => {
    let status: ApprovalStepStatus;
    if (r.status === "approved") status = "disetujui";
    else if (r.status === "rejected") status = "ditolak";
    else if (a.status === "waiting" && !waitingSeen) {
      status = "menunggu"; // approver pertama yang belum bertindak = giliran saat ini
      waitingSeen = true;
    } else status = "belum_giliran";

    return {
      level: r.level as ApprovalStep["level"],
      approverId: r.user?.id ?? "",
      approverName: r.user?.name ?? "",
      status,
      timestamp: formatIsoDateTime(r.acted_at),
      note: r.note ?? undefined,
    };
  });
}

/** Riwayat disusun dari data approval semua revisi + waktu pengajuan terakhir. */
function buildHistory(a: ApiAssessmentItem, label: string): RevisionLog[] {
  const entries: { at: number; log: RevisionLog }[] = [];
  const at = (iso?: string | null) => (iso ? new Date(iso).getTime() : 0);

  (a.approvals ?? []).forEach((r) => {
    if (!r.acted_at || (r.status !== "approved" && r.status !== "rejected")) return;
    const approved = r.status === "approved";
    const who = r.user?.name ?? "Approver";
    const rev = (a.revision ?? 1) > 1 ? ` — revisi ${r.revision}` : "";
    const note = (r.note ?? "").trim();
    entries.push({
      at: at(r.acted_at),
      log: {
        id: `apr-${r.id}`,
        title: `${approved ? "Disetujui" : "Ditolak"} oleh ${who} (Level ${r.level})${rev}`,
        detail: note ? `${approved ? "Catatan" : "Alasan"}: "${note}"` : approved ? "Disetujui tanpa catatan" : "Ditolak tanpa alasan",
        timestamp: formatIsoDateTime(r.acted_at) ?? "",
        type: approved ? "approved" : "rejected",
      },
    });
  });

  if (a.submitted_at) {
    const rev = (a.revision ?? 1) > 1 ? ` (revisi ${a.revision})` : "";
    entries.push({
      at: at(a.submitted_at),
      log: {
        id: `sub-${a.id}-${a.revision}`,
        title: `Diajukan oleh ${a.assessed_by?.name ?? "Penilai"}`,
        detail: `Pengajuan penilaian ${a.employee?.name ?? ""} periode ${label}${rev}`,
        timestamp: formatIsoDateTime(a.submitted_at) ?? "",
        type: "submitted",
      },
    });
  }

  return entries.sort((x, y) => y.at - x.at).map((e) => e.log);
}

/** Butir penilaian = semua butir indikator, digabung dengan nilai yang sudah tersimpan. */
function buildIndicators(a: ApiAssessmentItem): AssessmentIndicatorScore[] {
  const details = a.indicator?.details;
  if (!details) return [];
  const saved = new Map((a.details ?? []).map((d) => [d.indicator_detail_id, d]));

  return details.map((d) => {
    const item = mapDetail(d);
    const row = saved.get(d.id);
    const yesNo = item.unitType === "yes_no";

    return {
      indicatorId: d.id,
      name: item.name,
      description: item.description,
      unitName: item.unitName,
      unitType: item.unitType,
      target: row ? (yesNo ? "Ya" : Number(row.target)) : item.target,
      weight: row ? Number(row.weight) : item.weight,
      realization: row ? (yesNo ? (Number(row.value) === 1 ? "Ya" : "Tidak") : Number(row.value)) : null,
      achievementPct: row && row.achievement != null ? Number(row.achievement) : null,
      score: row ? row.score_level : null,
      weightedValue: row ? Number(row.weighted_score) : null,
      direction: d.direction,
      scoreBasis: d.score_basis,
      scoreRules: item.scoreRules,
    };
  });
}

/**
 * Pemeta tunggal untuk daftar maupun detail: bagian yang tidak dimuat server
 * (butir, approval) menghasilkan larik kosong.
 */
export function mapAssessmentItem(a: ApiAssessmentItem): Assessment {
  const month = monthName(a.month);
  const label = `${month} ${a.year}`;
  const flow = buildFlow(a);
  const rejectedStep = a.status === "rejected" ? flow.find((s) => s.status === "ditolak") : undefined;
  const acted = new Set((a.approvals ?? []).filter((r) => r.status !== "waiting" && r.user?.id).map((r) => r.user!.id));

  return {
    id: a.id,
    employeeId: a.employee_id,
    evaluatorId: a.assessed_by?.id ?? "",
    evaluatorName: a.assessed_by?.name ?? "",
    periodMonth: month,
    periodYear: a.year,
    periodLabel: label,
    status: statusOfApi(a.status),
    currentLevel: a.status === "waiting" && a.awaiting ? (a.awaiting.level as ApprovalStep["level"]) : null,
    totalScore: Number(a.total ?? 0),
    evaluatorNote: a.note ?? "",
    updatedAt: formatIsoTimestamp(a.updated_at) ?? "—",
    approvedAt: formatIsoTimestamp(a.approved_at),
    rejectedBy: rejectedStep ? `${rejectedStep.approverName} (Level ${rejectedStep.level})` : undefined,
    rejectionNote: rejectedStep?.note,
    indicators: buildIndicators(a),
    approvalFlow: flow,
    revisionHistory: buildHistory(a, label),
    employee: employeeOf(a),
    employeeName: a.employee?.name ?? "",
    revision: a.revision,
    isEditable: a.is_editable,
    canDownloadPdf: a.can_download_pdf,
    detailsCount: a.details_count,
    canApprove: a.can_approve,
    actedApproverIds: Array.from(acted),
  };
}

// ---------- Karyawan yang boleh dinilai ----------
export interface ApiAssessable {
  id: string;
  name: string;
  company?: ApiMaster;
  branch?: ApiMaster;
  department?: ApiMaster;
  position?: ApiMaster;
  access: { via: "hierarchy" | "grant" | "both"; hierarchy_level: number | null; grant_ids: string[] };
}

export type AssessableEmployee = Employee & { accessVia: ApiAssessable["access"]["via"] };

export function mapAssessable(a: ApiAssessable): AssessableEmployee {
  return {
    id: a.id,
    nik: "",
    name: a.name,
    initials: initialsOf(a.name),
    email: "",
    // tidak ikut di snapshot penilaian, sama seperti nik dan email
    employmentType: "" as Employee["employmentType"],
    positionId: a.position?.id ?? "",
    positionName: a.position?.level || a.position?.name || "",
    departmentId: a.department?.id ?? "",
    departmentName: a.department?.name ?? "",
    areaId: a.branch?.id ?? "",
    areaName: a.branch?.name ?? "",
    companyId: a.company?.id ?? "",
    managerId: null,
    avatarTone: avatarToneOf(a.id),
    active: true,
    accessVia: a.access?.via ?? "hierarchy",
  };
}
