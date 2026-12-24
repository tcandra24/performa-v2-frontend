import type { AccessPermission, AppRole } from "@/lib/api/users";

/** Sama dengan PROTECTED_PERMISSIONS di backend */
export const SYSTEM_PERMISSIONS = ["role.view", "role.manage", "permission.view", "permission.manage"];

/** Role bawaan dan izin yang tidak boleh dicabut darinya (sama dengan aturan backend) */
export const PROTECTED_ROLE = "admin";
export const isLockedPermission = (roleName: string, permName: string) => roleName === PROTECTED_ROLE && (permName === "role.view" || permName === "role.manage");

export const GROUP_LABELS: Record<string, string> = {
  master: "Master Data",
  org: "Struktur Organisasi",
  kpi: "KPI & Penilaian",
  user: "Pengguna",
  role: "Role",
  permission: "Izin Akses",
};

const PERMISSION_DESCRIPTIONS: Record<string, string> = {
  "master.view": "Lihat data perusahaan, area, departemen, jabatan, dan karyawan",
  "master.manage": "Tambah, ubah, dan hapus data master perusahaan dan karyawan",
  "org.view": "Lihat bagan struktur organisasi dan daftar izin menilai",
  "org.manage": "Atur hierarki jabatan, batas level atasan, dan izin khusus",
  "kpi.view": "Lihat indikator KPI, daftar penilaian, dan ringkasan skor",
  "kpi.manage": "Kelola template indikator KPI, bobot butir, dan pengaturan approver",
  "kpi.assess": "Isi realisasi penilaian KPI dan berikan persetujuan",
  "user.view": "Lihat daftar pengguna",
  "user.manage": "Tambah, ubah, dan hapus pengguna",
  "role.view": "Lihat daftar role",
  "role.manage": "Tambah, ubah, dan hapus role",
  "permission.view": "Lihat daftar izin akses",
  "permission.manage": "Tambah, ubah, dan hapus izin akses",
};

export function splitPermissionName(name: string): { group: string; action: string } {
  const idx = name.indexOf(".");
  if (idx === -1) return { group: name.trim(), action: "" };
  return { group: name.slice(0, idx).trim(), action: name.slice(idx + 1).trim() };
}

export const getGroupLabel = (group: string) => GROUP_LABELS[group] ?? group.charAt(0).toUpperCase() + group.slice(1);

export function getPermissionDescription(name: string): string {
  if (PERMISSION_DESCRIPTIONS[name]) return PERMISSION_DESCRIPTIONS[name];
  const { group, action } = splitPermissionName(name);
  return action ? `Izin ${action} pada grup ${getGroupLabel(group)}` : `Izin akses ${name}`;
}

const GROUP_ORDER = ["master", "org", "kpi", "user", "role", "permission"];
const rank = (g: string) => GROUP_ORDER.indexOf(g) + 1 || GROUP_ORDER.length + 1;

/** Izin dikelompokkan per awalan nama, disaring kata kunci */
export function groupPermissions(perms: AccessPermission[], search: string): [string, AccessPermission[]][] {
  const q = search.trim().toLowerCase();
  const map = new Map<string, AccessPermission[]>();
  perms.forEach((perm) => {
    if (q && !perm.name.toLowerCase().includes(q) && !getPermissionDescription(perm.name).toLowerCase().includes(q)) return;
    const { group } = splitPermissionName(perm.name);
    map.set(group, [...(map.get(group) ?? []), perm]);
  });
  return Array.from(map.entries()).sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
}

export const ROLE_BADGE_CLASS: Record<AppRole["tone"], string> = {
  primary: "bg-primary-soft text-on-primary-soft",
  success: "bg-success-soft text-on-success-soft",
  info: "bg-info-soft text-on-info-soft",
  warning: "bg-warning-soft text-on-warning-soft",
  muted: "bg-surface-muted text-on-surface-subtle",
};

export const ROLE_BAR_CLASS: Record<AppRole["tone"], string> = {
  primary: "bg-primary",
  success: "bg-success",
  info: "bg-info",
  warning: "bg-warning",
  muted: "bg-on-surface-subtle",
};
