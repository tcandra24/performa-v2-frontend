import type { ModuleId } from "@/lib/modules";

export type Can = (permission: string) => boolean;

/** Izin baca tiap halaman, disamakan dengan routes/api.php. Halaman yang tidak tercantum terbuka untuk semua user login. */
const PAGE_PERMISSIONS: [prefix: string, permission: string][] = [
  ["/master", "master.view"],
  ["/structural-chart", "org.view"],
  ["/assess-permission", "org.view"],
  ["/indicator", "kpi.view"],
  ["/approver-settings", "kpi.view"],
  ["/setting/users", "user.view"],
  ["/setting/roles", "role.view"],
  ["/setting/permissions", "permission.view"],
  ["/setting/audit-logs", "audit.view"],
];

export function canAccess(can: Can, path: string): boolean {
  const rule = PAGE_PERMISSIONS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  return !rule || can(rule[1]);
}

/** Halaman tiap modul, berurutan; yang pertama boleh dibuka menjadi tujuan modul */
export const MODULE_PAGES: Record<ModuleId, string[]> = {
  home: ["/home"],
  kpi: ["/"],
  master: ["/master/employees", "/structural-chart"],
  setting: ["/setting/users", "/setting/roles", "/setting/permissions", "/setting/audit-logs"],
};
