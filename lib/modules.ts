import { Building2, Home, Settings, Target } from "lucide-react";
import type React from "react";

export type ModuleId = "home" | "kpi" | "master" | "setting";

export type ModuleGroup = "modul" | "administrasi";

export interface AppModuleDefinition {
  id: ModuleId;
  name: string;
  description: string;
  shortDescription: string;
  cardDescription: string;
  href?: string;
  group: ModuleGroup;
  icon: React.ComponentType<{ className?: string }>;
  badge?: {
    label: string;
    tone: "neutral" | "warning";
  };
  disabled?: boolean;
  /** Whether to show inside the sidebar popover switcher (matches compact design) */
  showInSwitcher: boolean;
  /** Styling classes tailored to module accent color */
  headerTileClass: string;
  softTileClass: string;
  activeRowTileClass: string;
  cardHoverBorderClass: string;
  cardLinkTextClass: string;
  match: (pathname: string) => boolean;
}

export const HOME_MODULE: AppModuleDefinition = {
  id: "home",
  name: "Beranda",
  description: "Ringkasan dan daftar semua modul Performa",
  shortDescription: "Daftar semua modul",
  cardDescription: "Pusat navigasi untuk seluruh modul aplikasi Performa.",
  href: "/home",
  group: "modul",
  icon: Home,
  showInSwitcher: false,
  headerTileClass: "bg-primary text-on-primary",
  softTileClass: "bg-primary-soft text-on-primary-soft",
  activeRowTileClass: "bg-surface text-primary border border-primary/20",
  cardHoverBorderClass: "hover:border-primary",
  cardLinkTextClass: "text-primary",
  match: (p) => p === "/home",
};

export const APP_MODULES: AppModuleDefinition[] = [
  {
    id: "kpi",
    name: "Penilaian KPI",
    description: "Indikator, penilaian, dan persetujuan kinerja",
    shortDescription: "Indikator, penilaian, dan persetujuan",
    cardDescription: "Kelola target indikator, penilaian karyawan, dan alur persetujuan berkala.",
    href: "/",
    group: "modul",
    icon: Target,
    showInSwitcher: true,
    headerTileClass: "bg-primary text-on-primary",
    softTileClass: "bg-primary-soft text-on-primary-soft",
    activeRowTileClass: "bg-surface text-primary border border-primary/20",
    cardHoverBorderClass: "hover:border-primary",
    cardLinkTextClass: "text-primary",
    match: (p) => p === "/" || p.startsWith("/assessment") || p.startsWith("/approval") || p.startsWith("/indicator") || p.startsWith("/approver-settings") || p.startsWith("/assess-permission"),
  },
  {
    id: "master",
    name: "Master Data",
    description: "Karyawan, perusahaan, area, departemen, jabatan, satuan",
    shortDescription: "Karyawan, perusahaan, area, jabatan",
    cardDescription: "Atur bagan struktur organisasi, data karyawan, perusahaan, area, dan jabatan.",
    href: "/master/employees",
    group: "administrasi",
    icon: Building2,
    showInSwitcher: true,
    headerTileClass: "bg-sky-accent text-on-primary",
    softTileClass: "bg-sky-soft text-on-sky-soft",
    activeRowTileClass: "bg-surface text-sky-accent border border-sky-accent/25",
    cardHoverBorderClass: "hover:border-sky-accent",
    cardLinkTextClass: "text-on-sky-soft",
    match: (p) => p.startsWith("/master") || p === "/bagan-struktur",
  },
  {
    id: "setting",
    name: "Pengaturan",
    description: "Pengguna, role, dan izin akses",
    shortDescription: "Pengguna, role, dan izin akses",
    cardDescription: "Kelola akun pengguna, pengelompokan role, dan matriks izin akses sistem.",
    href: "/setting/users",
    group: "administrasi",
    icon: Settings,
    showInSwitcher: true,
    headerTileClass: "bg-slate-accent text-on-primary",
    softTileClass: "bg-slate-soft text-on-slate-soft",
    activeRowTileClass: "bg-surface text-slate-accent border border-border-strong",
    cardHoverBorderClass: "hover:border-slate-accent",
    cardLinkTextClass: "text-on-slate-soft",
    match: (p) => p.startsWith("/setting/"),
  },
];

export function getActiveModule(pathname: string): AppModuleDefinition {
  if (HOME_MODULE.match(pathname)) return HOME_MODULE;
  const matched = APP_MODULES.find((mod) => mod.match(pathname));
  return matched || APP_MODULES[0];
}

export function getModuleById(id: ModuleId): AppModuleDefinition | undefined {
  if (id === "home") return HOME_MODULE;
  return APP_MODULES.find((m) => m.id === id);
}

export const RECENT_MODULES_STORAGE_KEY = "performa_recent_modules_v1";
export const DEFAULT_RECENT_MODULE_IDS: ModuleId[] = ["kpi", "master"];

export function readRecentModuleIds(): ModuleId[] {
  if (typeof window === "undefined") return DEFAULT_RECENT_MODULE_IDS;
  try {
    const raw = window.localStorage.getItem(RECENT_MODULES_STORAGE_KEY);
    if (!raw) return DEFAULT_RECENT_MODULE_IDS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_RECENT_MODULE_IDS;
    const valid = parsed.filter((id): id is ModuleId => typeof id === "string" && APP_MODULES.some((mod) => mod.id === id && !mod.disabled && Boolean(mod.href)));
    return valid.length > 0 ? valid.slice(0, 3) : DEFAULT_RECENT_MODULE_IDS;
  } catch {
    return DEFAULT_RECENT_MODULE_IDS;
  }
}

export function recordRecentModuleId(id: ModuleId): ModuleId[] {
  const mod = getModuleById(id);
  if (!mod || mod.disabled || !mod.href || id === "home") {
    return readRecentModuleIds();
  }
  const current = readRecentModuleIds();
  const next = [id, ...current.filter((item) => item !== id)].slice(0, 3);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(RECENT_MODULES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}
