import { initialsOf } from "@/lib/api/auth";

export interface ApiAuditLog {
  id: number;
  event: string;
  subject: string | null;
  label: string | null;
  causer: string | null;
  ip: string | null;
  old: Record<string, unknown>;
  new: Record<string, unknown>;
  created_at: string;
}

export type ActorTone = "primary" | "slate" | "warning" | "info" | "success" | "danger";

export interface AuditEntry {
  id: number;
  event: string;
  actionLabel: string;
  objectType: string;
  objectName: string;
  actorName: string;
  actorInitials: string;
  actorTone: ActorTone;
  ipAddress: string;
  displayTime: string;
  changes: { column: string; before: string | string[]; after: string | string[] }[];
}

export const ACTION_LABELS: Record<string, string> = {
  created: "Buat",
  updated: "Ubah",
  deleted: "Hapus",
  restored: "Pulihkan",
  login: "Login",
  login_failed: "Login gagal",
  password_changed: "Ganti kata sandi",
  password_reset: "Reset kata sandi",
};

export const OBJECT_LABELS: Record<string, string> = {
  User: "Pengguna",
  Role: "Role",
  Permission: "Izin Akses",
  Employee: "Karyawan",
  EmployeePlacement: "Penempatan",
  OrgNode: "Node Struktur",
  Company: "Perusahaan",
  Branch: "Area",
  Department: "Departemen",
  Position: "Jabatan",
  Unit: "Satuan",
  Indicator: "Indikator",
  IndicatorDetail: "Butir Indikator",
  Assessment: "Penilaian",
  AssessmentDetail: "Butir Penilaian",
  AssessmentApproval: "Persetujuan",
  AssessorGrant: "Izin Menilai",
  CompanySetting: "Pengaturan Perusahaan",
  Sesi: "Sesi",
};

const TONES: ActorTone[] = ["primary", "slate", "info", "success"];
/** Warna avatar tetap untuk nama yang sama */
const toneOf = (name: string) => TONES[Array.from(name).reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];

const formatTime = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function toText(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const toValue = (value: unknown): string | string[] => (Array.isArray(value) ? value.map(toText) : toText(value));

export function mapAuditLog(log: ApiAuditLog): AuditEntry {
  const isSession = log.event === "login" || log.event === "login_failed";
  const actorName = log.causer ?? (log.event === "login_failed" ? "Tidak dikenal" : "Sistem");
  const columns = Array.from(new Set([...Object.keys(log.old), ...Object.keys(log.new)]));

  return {
    id: log.id,
    event: log.event,
    actionLabel: ACTION_LABELS[log.event] ?? log.event,
    objectType: isSession ? "Sesi" : log.subject ? (OBJECT_LABELS[log.subject] ?? log.subject) : "—",
    objectName: log.label ?? "—",
    actorName,
    actorInitials: log.causer ? initialsOf(log.causer) : "?",
    actorTone: log.causer ? toneOf(log.causer) : "warning",
    ipAddress: log.ip ?? "—",
    displayTime: formatTime(log.created_at),
    changes: columns.map((column) => ({ column, before: toValue(log.old[column]), after: toValue(log.new[column]) })),
  };
}
