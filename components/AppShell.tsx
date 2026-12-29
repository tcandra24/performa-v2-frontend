"use client";

import { ForcePasswordChange } from "@/components/ForcePasswordChange";
import { useAppModules } from "@/hooks/use-app-modules";
import { canAccess } from "@/lib/access";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  Bell,
  Briefcase,
  Building,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  ClipboardCheck,
  ClipboardList,
  Home,
  Info,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  UserRound,
  MapPin,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Ruler,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Target,
  UserCog,
  Users,
  UsersRound,
  X,
  User,
} from "lucide-react";
import { usePerforma } from "@/context/PerformaContext";
import { getActiveModule } from "@/lib/modules";
import { NewAssessmentDrawer } from "./NewAssessmentDrawer";
import { AvatarCircle } from "./StatusBadge";
import { MONTH_NAMES } from "@/lib/api/assessments";
import { NO_ASSESSMENTS, useAssessments, usePendingApprovals } from "@/hooks/use-assessments";
import { useDebounced } from "@/hooks/use-debounced";
import { useNotifications } from "@/hooks/use-notifications";

import { NavSection } from "@/lib/types";

import { MobileModuleList, SidebarModulePopover, TopBarModuleLauncher, useRecentModuleIds } from "./ModuleSwitcher";
import { ThemeToggle } from "./ThemeToggle";

interface AppShellProps {
  breadcrumbs?: { label: string; href?: string }[];
  children: React.ReactNode;
}

/** 12 bulan terakhir (bulan berjalan di urutan pertama), mis. "Desember 2026". */
const PERIOD_OPTIONS = Array.from({ length: 12 }, (_, i) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - i);
  return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
});

export function AppShell({ breadcrumbs, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, currentUser, can, logout, selectedPeriod, setSelectedPeriod, globalSearch, setGlobalSearch, sidebarCollapsed, setSidebarCollapsed, toast, dismissToast } = usePerforma();

  const { notifications, unreadCount: unreadNotifs, markAllRead: markAllNotificationsRead } = useNotifications();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileModuleExpanded, setMobileModuleExpanded] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [moduleSwitcherOpen, setModuleSwitcherOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const moduleSwitcherRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLDivElement>(null);

  const modules = useAppModules();
  const activeModule = useMemo(() => getActiveModule(pathname), [pathname]);
  const { trackModuleVisit } = useRecentModuleIds();

  useEffect(() => {
    if (hydrated && !currentUser) {
      router.replace("/login");
    }
  }, [hydrated, currentUser, router]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (moduleSwitcherRef.current && !moduleSwitcherRef.current.contains(target)) {
        setModuleSwitcherOpen(false);
      }
      if (launcherRef.current && !launcherRef.current.contains(target)) {
        setLauncherOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setUserMenuOpen(false);
        setSearchFocused(false);
        setModuleSwitcherOpen(false);
        setLauncherOpen(false);
        setMobileMenuOpen(false);
        setMobileModuleExpanded(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // jumlah antrean persetujuan untuk lencana menu (disegarkan tiap menit)
  const pendingQ = usePendingApprovals({ enabled: !!currentUser, poll: true });
  const pendingApprovals = pendingQ.data ?? NO_ASSESSMENTS;

  // pencarian global: nama karyawan, diproses server setelah jeda mengetik
  const debouncedSearch = useDebounced(globalSearch.trim(), 300);
  const searchQ = useAssessments({ search: debouncedSearch }, { enabled: !!currentUser && debouncedSearch.length >= 2 });

  const searchResults = useMemo(() => {
    if (debouncedSearch.length < 2) return [];
    return (searchQ.data ?? NO_ASSESSMENTS).flatMap((a) => (a.employee ? [{ assessment: a, employee: a.employee }] : [])).slice(0, 6);
  }, [debouncedSearch, searchQ.data]);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  if (!hydrated || !currentUser) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3 text-on-surface-muted text-[14px]">
          <Activity className="w-5 h-5 text-primary animate-pulse" />
          <span>Memuat Performa...</span>
        </div>
      </div>
    );
  }

  // kata sandi sementara: tidak ada halaman lain sebelum diganti
  if (currentUser.mustChangePassword) {
    return <ForcePasswordChange onLogout={handleLogout} />;
  }

  let navSections: NavSection[] = [];
  if (activeModule.id === "home") {
    navSections = [
      {
        title: null,
        items: [{ href: "/home", label: "Beranda", icon: Home, match: (p) => p === "/home" }],
      },
      {
        title: "MODUL",
        items: [
          {
            href: "/",
            label: "Penilaian KPI",
            icon: Target,
            badge: pendingApprovals.length,
            moduleIdToTrack: "kpi",
            match: () => false,
          },
          // {
          //   href: '/penilaian',
          //   label: 'Laporan Bulanan',
          //   icon: BarChart3,
          //   moduleIdToTrack: 'laporan',
          //   match: () => false,
          // },
          // {
          //   label: 'Cuti & Absensi',
          //   icon: CalendarCheck2,
          //   tag: 'Segera',
          //   disabled: true,
          //   match: () => false,
          // },
        ],
      },
      {
        title: "ADMINISTRASI",
        items: [
          {
            href: "/master/employees",
            label: "Master Data",
            icon: Building2,
            moduleIdToTrack: "master",
            match: () => false,
          },
          {
            href: "/setting/users",
            label: "Pengaturan",
            icon: Settings,
            moduleIdToTrack: "setting",
            match: () => false,
          },
        ],
      },
    ];
  } else if (activeModule.id === "master") {
    navSections = [
      {
        title: "MASTER DATA",
        items: [
          { href: "/master/employees", label: "Karyawan", icon: Users, match: (p: string) => p.startsWith("/master/employees") },
          { href: "/master/companies", label: "Perusahaan", icon: Building2, match: (p: string) => p === "/master/companies" },
          { href: "/master/branches", label: "Area", icon: MapPin, match: (p: string) => p === "/master/branches" },
          { href: "/master/departments", label: "Departemen", icon: Building, match: (p: string) => p === "/master/departments" },
          { href: "/master/positions", label: "Jabatan", icon: Briefcase, match: (p: string) => p === "/master/positions" },
          { href: "/master/units", label: "Satuan", icon: Ruler, match: (p: string) => p === "/master/units" },
        ],
      },
      {
        title: "STRUKTUR ORGANISASI",
        items: [
          {
            href: "/structural-chart",
            label: "Bagan Struktur",
            icon: Network,
            match: (p: string) => p === "/structural-chart",
          },
        ],
      },
    ];
  } else if (activeModule.id === "setting") {
    navSections = [
      {
        title: "PENGATURAN",
        items: [
          { href: "/setting/users", label: "Pengguna", icon: UsersRound, match: (p: string) => p === "/setting/users" },
          { href: "/setting/roles", label: "Role", icon: Shield, match: (p: string) => p.startsWith("/setting/roles") },
          { href: "/setting/permissions", label: "Izin Akses", icon: KeyRound, match: (p: string) => p === "/setting/permissions" },
          { href: "/setting/audit-logs", label: "Audit Log", icon: History, match: (p: string) => p === "/setting/audit-logs" },
        ],
      },
    ];
  } else {
    navSections = [
      {
        title: null,
        items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard, match: (p) => p === "/" }],
      },
      {
        title: "PENILAIAN",
        items: [
          {
            href: "/assessment",
            label: "Daftar Penilaian",
            icon: ClipboardList,
            match: (p: string) => p.startsWith("/assessment"),
          },
          {
            href: "/approval",
            label: "Persetujuan",
            icon: ClipboardCheck,
            badge: pendingApprovals.length,
            match: (p: string) => p.startsWith("/approval"),
          },
        ],
      },
      {
        title: "INDIKATOR KPI",
        items: [
          { href: "/indicator", label: "Indikator", icon: Target, match: (p: string) => p.startsWith("/indicator") },
          {
            href: "/approver-settings",
            label: "Pengaturan Approver",
            icon: UserCog,
            match: (p: string) => p === "/approver-settings",
          },
        ],
      },
      {
        title: "AKSES",
        items: [
          {
            href: "/assess-permission",
            label: "Izin Menilai",
            icon: ShieldCheck,
            match: (p: string) => p === "/assess-permission",
          },
        ],
      },
    ];
  }

  navSections.push({
    title: "AKUN",
    items: [
      {
        href: "/profile",
        label: "Profil Saya",
        icon: User,
        match: (p) => p.startsWith("/profile"),
      },
    ],
  });

  // hanya tampilkan menu yang boleh dibuka; bagian yang kosong ikut hilang
  navSections = navSections
    .map((section) => ({
      ...section,
      items: section.items.flatMap((item) => {
        if (item.moduleIdToTrack) {
          const mod = modules.find((m) => m.id === item.moduleIdToTrack);
          return mod ? [{ ...item, href: mod.href }] : [];
        }
        return !item.href || canAccess(can, item.href) ? [item] : [];
      }),
    }))
    .filter((section) => section.items.length > 0);

  const ActiveModuleIcon = activeModule.icon;
  const effectiveBreadcrumbs = breadcrumbs || [{ label: "Performa", href: "/home" }, { label: activeModule.name }];
  const currentPageTitle = effectiveBreadcrumbs[effectiveBreadcrumbs.length - 1]?.label ?? activeModule.name;

  const closeMobileDrawer = () => {
    setMobileMenuOpen(false);
    setMobileModuleExpanded(false);
  };

  const renderNavMenu = (isCollapsedDesktop: boolean, isMobile = false) => {
    if (isCollapsedDesktop) {
      return (
        <nav aria-label="Navigasi utama" className="p-3 flex flex-col items-center gap-4">
          {navSections.map((section, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <div className="w-8 border-t border-border" />}
              <div className="flex flex-col items-center gap-1 w-full">
                {section.items.map((item) => {
                  const active = item.match(pathname);
                  const Icon = item.icon;
                  const tooltipText = typeof item.badge === "number" && item.badge > 0 ? `${item.label} (${item.badge})` : item.tag ? `${item.label} (${item.tag})` : item.label;

                  if (item.disabled || !item.href) {
                    return (
                      <div key={item.label} title={tooltipText} aria-label={tooltipText} aria-disabled="true" className="group relative flex items-center justify-center w-10 h-10 rounded-lg text-on-surface-muted/70 cursor-not-allowed">
                        <Icon className="w-5 h-5 shrink-0" />
                        <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-2 px-2.5 py-1 rounded-lg bg-on-surface text-surface text-[12px] font-medium whitespace-nowrap shadow-md z-50">
                          {tooltipText}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.href + item.label}
                      href={item.href}
                      onClick={() => {
                        if (item.moduleIdToTrack) trackModuleVisit(item.moduleIdToTrack);
                      }}
                      title={tooltipText}
                      aria-label={tooltipText}
                      aria-current={active ? "page" : undefined}
                      className={`group relative flex items-center justify-center w-10 h-10 rounded-lg transition-colors ${active ? "bg-primary-soft text-primary" : "text-on-surface-subtle hover:bg-surface-subtle hover:text-on-surface"}`}
                    >
                      <Icon className="w-5 h-5 shrink-0" />
                      {typeof item.badge === "number" && item.badge > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-warning ring-2 ring-surface" aria-hidden="true" />}
                      <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-2 px-2.5 py-1 rounded-lg bg-on-surface text-surface text-[12px] font-medium whitespace-nowrap shadow-md z-50">
                        {tooltipText}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </React.Fragment>
          ))}
        </nav>
      );
    }

    return (
      <nav aria-label="Navigasi utama" className="p-3 flex flex-col gap-5">
        {navSections.map((section, idx) => (
          <div key={idx} className="flex flex-col gap-1">
            {section.title && <p className="px-3 pb-1 text-[11px] font-semibold tracking-[0.4px] uppercase text-on-surface-muted">{section.title}</p>}
            {section.items.map((item) => {
              const active = item.match(pathname);
              const Icon = item.icon;

              if (item.disabled || !item.href) {
                return (
                  <span key={item.label} aria-disabled="true" className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-on-surface-subtle cursor-default">
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-5 h-5 shrink-0 opacity-65" />
                      <span className="text-[14px] font-medium truncate">{item.label}</span>
                    </span>
                    {item.tag && <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold shrink-0">{item.tag}</span>}
                  </span>
                );
              }

              return (
                <Link
                  key={item.href + item.label}
                  href={item.href}
                  onClick={() => {
                    if (item.moduleIdToTrack) trackModuleVisit(item.moduleIdToTrack);
                    if (isMobile) closeMobileDrawer();
                  }}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
                    active ? "bg-primary-soft text-on-primary-soft" : "text-on-surface-subtle hover:bg-surface-subtle hover:text-on-surface"
                  }`}
                >
                  {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-primary" aria-hidden="true" />}
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-5 h-5 shrink-0 ${active ? "text-primary" : ""}`} />
                    <span className="text-[14px] font-medium truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && (
                    <span
                      role="status"
                      className={`inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[12px] font-medium tabular-nums ${item.badge > 0 ? "bg-warning-soft text-on-warning-soft" : "bg-surface-muted text-on-surface-subtle"}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    );
  };

  return (
    <div className="min-h-screen flex w-full bg-background overflow-x-clip">
      {/* Subtle scrim behind desktop Module Switcher Popover */}
      {moduleSwitcherOpen && <div onClick={() => setModuleSwitcherOpen(false)} aria-hidden="true" className="hidden lg:block fixed inset-0 bg-on-surface/5 z-30" />}

      {/* Desktop Left Sidebar */}
      <aside className={`hidden lg:flex flex-col justify-between shrink-0 min-h-screen bg-surface border-r border-border transition-[width] duration-200 relative ${moduleSwitcherOpen ? "z-40" : "z-20"} ${sidebarCollapsed ? "w-18" : "w-66"}`}>
        <div>
          {/* Module Switcher Header */}
          <div ref={moduleSwitcherRef} className={`p-3 border-b border-border relative ${sidebarCollapsed ? "flex justify-center" : "flex items-center gap-1.5"}`}>
            {sidebarCollapsed ? (
              <button
                type="button"
                onClick={() => setModuleSwitcherOpen((v) => !v)}
                title={activeModule.name}
                aria-expanded={moduleSwitcherOpen}
                aria-haspopup="dialog"
                aria-label={`${activeModule.name} — Ganti modul`}
                className={`group relative w-10 h-10 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${moduleSwitcherOpen ? "bg-surface-muted" : "hover:bg-surface-muted"}`}
              >
                <span className={`w-8 h-8 rounded-lg ${activeModule.headerTileClass} flex items-center justify-center shrink-0`}>
                  <ActiveModuleIcon className="w-4.5 h-4.5" />
                </span>
                {!moduleSwitcherOpen && (
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-2 px-2.5 py-1 rounded-lg bg-on-surface text-surface text-[12px] font-medium whitespace-nowrap shadow-md z-50">
                    {activeModule.name}
                  </span>
                )}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setModuleSwitcherOpen((v) => !v)}
                  aria-expanded={moduleSwitcherOpen}
                  aria-haspopup="dialog"
                  aria-label="Ganti modul aplikasi"
                  className={`flex-1 min-w-0 h-10 px-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer ${moduleSwitcherOpen ? "bg-surface-muted" : "hover:bg-surface-muted"}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-8 h-8 rounded-lg ${activeModule.headerTileClass} flex items-center justify-center shrink-0`}>
                      <ActiveModuleIcon className="w-4.5 h-4.5" />
                    </span>
                    <span className="flex flex-col text-left min-w-0">
                      <span className="text-[11px] font-semibold tracking-[0.2px] text-on-surface-muted leading-none">Performa</span>
                      <span className="text-[14px] font-semibold text-on-surface leading-tight truncate">{activeModule.name}</span>
                    </span>
                  </span>
                  <ChevronsUpDown className="w-4 h-4 text-on-surface-muted shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModuleSwitcherOpen(false);
                    setSidebarCollapsed(true);
                  }}
                  aria-label="Ciutkan sidebar"
                  title="Ciutkan sidebar"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors shrink-0 cursor-pointer"
                >
                  <PanelLeftClose className="w-4.5 h-4.5" />
                </button>
              </>
            )}

            <SidebarModulePopover open={moduleSwitcherOpen} collapsed={sidebarCollapsed} activeModuleId={activeModule.id} onClose={() => setModuleSwitcherOpen(false)} />
          </div>

          {/* Navigation Menu */}
          {renderNavMenu(sidebarCollapsed, false)}
        </div>

        {/* Bottom User Card */}
        <div className={`p-3 border-t border-border ${sidebarCollapsed ? "flex justify-center" : ""}`}>
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setUserMenuOpen((v) => !v)}
              title={`${currentUser.name} — ${currentUser.roleLabel}`}
              aria-label={currentUser.name}
              className="w-9 h-9 rounded-full bg-primary-soft text-on-primary-soft flex items-center justify-center text-[12px] font-medium hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
            >
              {currentUser.initials}
            </button>
          ) : (
            <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface-subtle">
              <Link href="/profile" className="flex items-center gap-2.5 min-w-0 flex-1 rounded-md hover:opacity-85 transition-opacity" title="Buka Profil Saya">
                <AvatarCircle initials={currentUser.initials} tone={currentUser.avatarTone} size="md" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[14px] font-semibold text-on-surface truncate">{currentUser.name}</span>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[12px] text-on-surface-muted truncate">{currentUser.roleLabel}</span>
                    {currentUser.roles.length > 1 && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[10px] font-semibold leading-none tabular-nums shrink-0">{currentUser.roles.length} Role</span>
                    )}
                  </div>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Keluar"
                title="Keluar"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-muted hover:text-danger hover:bg-danger-soft transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-4.5 h-4.5" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div onClick={closeMobileDrawer} className="fixed inset-0 bg-on-surface/40" aria-hidden="true" />
          <aside role="dialog" aria-label="Menu navigasi dan pengalih modul" className="relative z-10 w-[85%] max-w-83 h-dvh bg-surface border-r border-border shadow-2xl flex flex-col justify-between overflow-hidden">
            <div className="flex flex-col min-h-0 flex-1 overflow-y-auto">
              {/* Drawer Top Bar: Switcher Toggle + Close X */}
              <div className="p-3 border-b border-border flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileModuleExpanded((v) => !v)}
                  aria-expanded={mobileModuleExpanded}
                  aria-label={mobileModuleExpanded ? "Tutup daftar modul" : "Buka daftar modul"}
                  className={`flex-1 h-10 px-2.5 rounded-lg flex items-center justify-between gap-2 min-w-0 transition-colors ${mobileModuleExpanded ? "bg-surface-muted" : "hover:bg-surface-muted"}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-8 h-8 rounded-lg ${activeModule.headerTileClass} flex items-center justify-center shrink-0`}>
                      <ActiveModuleIcon className="w-4.5 h-4.5" />
                    </span>
                    <span className="flex flex-col text-left min-w-0">
                      <span className="text-[11px] font-semibold tracking-[0.2px] text-on-surface-muted leading-none">Performa</span>
                      <span className="text-[14px] font-semibold text-on-surface leading-tight truncate">{activeModule.name}</span>
                    </span>
                  </span>
                  {mobileModuleExpanded ? <ChevronUp className="w-4.5 h-4.5 text-on-surface-subtle shrink-0" /> : <ChevronDown className="w-4.5 h-4.5 text-on-surface-subtle shrink-0" />}
                </button>

                <button type="button" onClick={closeMobileDrawer} aria-label="Tutup menu" className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-muted shrink-0">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {mobileModuleExpanded ? <MobileModuleList activeModuleId={activeModule.id} onSelectComplete={closeMobileDrawer} /> : renderNavMenu(false, true)}
            </div>

            {/* Bottom User Card */}
            <div className="p-3 border-t border-border shrink-0">
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface-subtle">
                <Link href="/profile" onClick={closeMobileDrawer} className="flex items-center gap-2.5 min-w-0 flex-1 rounded-md hover:opacity-85 transition-opacity" title="Buka Profil Saya">
                  <AvatarCircle initials={currentUser.initials} tone={currentUser.avatarTone} size="md" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[14px] font-semibold text-on-surface truncate">{currentUser.name}</span>
                    <span className="text-[12px] text-on-surface-muted truncate">{currentUser.roleLabel}</span>
                  </div>
                </Link>
                <button type="button" onClick={handleLogout} aria-label="Keluar" title="Keluar" className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-muted hover:text-danger hover:bg-danger-soft shrink-0">
                  <LogOut className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Bar */}
        <header className="h-14 sm:h-16 bg-surface border-b border-border px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setMobileModuleExpanded(false);
                setMobileMenuOpen(true);
              }}
              aria-label="Buka navigasi"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border text-on-surface-subtle hover:bg-surface-subtle shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {sidebarCollapsed && (
              <button
                type="button"
                onClick={() => {
                  setModuleSwitcherOpen(false);
                  setSidebarCollapsed(false);
                }}
                aria-label="Perluas sidebar"
                title="Perluas sidebar"
                className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface text-on-surface-subtle hover:text-on-surface hover:bg-surface-subtle transition-colors shrink-0 cursor-pointer"
              >
                <PanelLeftOpen className="w-4.5 h-4.5" />
              </button>
            )}

            {/* Mobile Mini Module Tile + Title */}
            <div className="lg:hidden flex items-center gap-2 min-w-0">
              <span className={`w-7 h-7 rounded-lg ${activeModule.headerTileClass} flex items-center justify-center shrink-0`}>
                <ActiveModuleIcon className="w-4 h-4" />
              </span>
              <span className="text-[14px] font-semibold text-on-surface truncate">{currentPageTitle}</span>
            </div>

            <nav aria-label="Breadcrumb" className="hidden lg:flex items-center gap-2 min-w-0">
              {effectiveBreadcrumbs.map((crumb, idx, arr) => {
                const isLast = idx === arr.length - 1;
                return (
                  <React.Fragment key={idx}>
                    {idx > 0 && <ChevronRight className="w-4 h-4 text-on-surface-muted shrink-0" />}
                    {crumb.href && !isLast ? (
                      <Link href={crumb.href} className="text-[12px] font-medium text-on-surface-muted hover:text-on-surface transition-colors whitespace-nowrap">
                        {crumb.label}
                      </Link>
                    ) : !isLast ? (
                      <span className="text-[12px] font-medium text-on-surface-muted whitespace-nowrap">{crumb.label}</span>
                    ) : (
                      <span className="text-[14px] font-semibold text-on-surface truncate">{crumb.label}</span>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 shrink-0">
            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Cari karyawan atau penilaian"
              aria-expanded={mobileSearchOpen}
              className={`md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
                mobileSearchOpen ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-on-surface-subtle hover:bg-surface-subtle"
              }`}
            >
              {mobileSearchOpen ? <X className="w-4.5 h-4.5" /> : <Search className="w-4.5 h-4.5" />}
            </button>
            {/* Global Search */}
            <div ref={searchRef} className="relative hidden md:block w-64 lg:w-72">
              <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Cari karyawan, penilaian..."
                aria-label="Cari karyawan atau penilaian"
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-border bg-surface-subtle text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:bg-surface focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-border rounded-xl shadow-lg overflow-hidden z-40">
                  {searchResults.length > 0 ? (
                    <div className="py-1 divide-y divide-border">
                      {searchResults.map(({ assessment, employee }) => (
                        <button
                          key={assessment.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            router.push(`/assessment/${assessment.id}`);
                          }}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-surface-subtle transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-on-surface truncate">{employee?.name}</p>
                            <p className="text-[11px] text-on-surface-muted truncate">
                              {employee?.departmentName} • {assessment.periodLabel}
                            </p>
                          </div>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle capitalize shrink-0">{assessment.status}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="px-4 py-3 text-[12px] text-on-surface-muted">Tidak ditemukan hasil untuk &ldquo;{globalSearch}&rdquo;.</p>
                  )}
                </div>
              )}
            </div>

            {/* Period Selector (KPI module only, sm+ to keep mobile top bar uncrowded) */}
            {activeModule.id === "kpi" && (
              <div className="relative hidden sm:block">
                <select
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  aria-label="Pilih periode penilaian"
                  className="appearance-none pl-2.5 pr-7 sm:pl-3 sm:pr-8 py-1.5 rounded-lg border border-border bg-surface text-[12px] sm:text-[14px] font-medium text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 cursor-pointer"
                >
                  {PERIOD_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-on-surface-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}

            {/* Theme Mode Switcher */}
            <ThemeToggle
              onAction={() => {
                setNotifOpen(false);
                setLauncherOpen(false);
                setUserMenuOpen(false);
              }}
            />

            {/* Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setLauncherOpen(false);
                  setUserMenuOpen(false);
                  setNotifOpen((v) => !v);
                }}
                aria-label="Notifikasi"
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border bg-surface text-on-surface-subtle hover:bg-surface-subtle hover:text-on-surface transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifs > 0 && <span role="status" aria-label="Notifikasi baru" className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-danger ring-2 ring-surface" />}
              </button>

              {notifOpen && (
                <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-full sm:mt-2 sm:w-80 bg-surface border border-border rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                    <span className="text-[14px] font-semibold text-on-surface">Notifikasi</span>
                    {unreadNotifs > 0 && (
                      <button type="button" onClick={markAllNotificationsRead} className="text-[12px] font-medium text-primary hover:text-primary-hover">
                        Tandai semua dibaca
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-border max-h-72 overflow-y-auto">
                    {notifications.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-on-surface-muted">Belum ada notifikasi.</p>}
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          if (n.assessmentId) router.push(`/assessment/${n.assessmentId}`);
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-surface-subtle transition-colors flex flex-col gap-1 ${n.read ? "opacity-75" : "bg-primary-soft/20"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-on-surface">{n.title}</span>
                          <span className="text-[11px] text-on-surface-muted shrink-0">{n.time}</span>
                        </div>
                        <p className="text-[12px] text-on-surface-subtle leading-4">{n.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Top Bar 3x3 Module Launcher */}
            <TopBarModuleLauncher
              open={launcherOpen}
              onToggle={() => {
                setNotifOpen(false);
                setUserMenuOpen(false);
                setLauncherOpen((v) => !v);
              }}
              onClose={() => setLauncherOpen(false)}
              activeModuleId={activeModule.id}
              containerRef={launcherRef}
            />

            {/* User Avatar & Demo Role Switcher Menu */}
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                aria-label={`Menu pengguna ${currentUser.name}`}
                className="flex items-center gap-1.5 sm:gap-2 pl-1 pr-1.5 sm:pl-1.5 sm:pr-2 py-1 rounded-lg hover:bg-surface-subtle transition-colors"
              >
                <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center text-[12px] font-medium">{currentUser.initials}</span>
                <ChevronDown className="w-4 h-4 text-on-surface-muted hidden sm:block" />
              </button>

              {userMenuOpen && (
                <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-full sm:mt-2 sm:w-72 max-h-[calc(100dvh-5rem)] overflow-y-auto bg-surface border border-border rounded-xl shadow-lg z-40">
                  <div className="px-4 py-3 border-b border-border bg-surface-subtle">
                    <p className="text-[14px] font-semibold text-on-surface">{currentUser.name}</p>
                    <p className="text-[12px] text-on-surface-muted">{currentUser.email}</p>
                    <p className="text-[11px] font-medium text-primary mt-0.5">{currentUser.roleLabel}</p>
                    {currentUser.roles.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1 mt-2">
                        {currentUser.roles.map((role) => {
                          return (
                            <span key={role} className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium leading-tight bg-primary-soft text-on-primary-soft">
                              {role}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    <ThemeToggle variant="segmented" />
                  </div>

                  <div className="p-2 flex flex-col gap-1">
                    <Link
                      href="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-2 text-[13px] transition-colors ${
                        pathname.startsWith("/profile") ? "bg-primary-soft text-on-primary-soft font-medium" : "text-on-surface-subtle hover:bg-surface-subtle"
                      }`}
                    >
                      <UserRound className="w-4 h-4" />
                      <span>Profil Saya</span>
                    </Link>
                    <button type="button" onClick={handleLogout} className="w-full px-2.5 py-2 rounded-lg flex items-center gap-2 text-[13px] text-danger hover:bg-danger-soft transition-colors">
                      <LogOut className="w-4 h-4" />
                      <span>Keluar ke Halaman Masuk</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Expandable Mobile Global Search Bar */}
        {mobileSearchOpen && (
          <div className="md:hidden bg-surface border-b border-border px-3 py-2.5 sticky top-14 z-19">
            <div className="relative">
              <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                autoFocus
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Cari karyawan, penilaian..."
                aria-label="Cari karyawan atau penilaian"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface-subtle text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:bg-surface focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            {globalSearch.trim().length > 0 && (
              <div className="mt-2 bg-surface border border-border rounded-xl shadow-md overflow-hidden divide-y divide-border">
                {searchResults.length > 0 ? (
                  searchResults.map(({ assessment, employee }) => (
                    <button
                      key={assessment.id}
                      type="button"
                      onClick={() => {
                        setMobileSearchOpen(false);
                        router.push(`/assessment/${assessment.id}`);
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-surface-subtle transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-on-surface truncate">{employee?.name}</p>
                        <p className="text-[11px] text-on-surface-muted truncate">
                          {employee?.departmentName} • {assessment.periodLabel}
                        </p>
                      </div>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle capitalize shrink-0">{assessment.status}</span>
                    </button>
                  ))
                ) : (
                  <p className="px-4 py-3 text-[12px] text-on-surface-muted">Tidak ditemukan hasil untuk &ldquo;{globalSearch}&rdquo;.</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Page Content */}
        {canAccess(can, pathname) ? (
          children
        ) : (
          <main className="flex-1 p-8 flex flex-col items-center justify-center text-center gap-2">
            <h1 className="text-[18px] font-semibold text-on-surface">Akses ditolak</h1>
            <p className="text-[14px] text-on-surface-muted">Anda tidak memiliki izin untuk membuka halaman ini.</p>
            <Link href="/home" className="mt-2 text-[14px] font-medium text-primary hover:text-primary-hover">
              Kembali ke Beranda
            </Link>
          </main>
        )}
      </div>

      {/* Global New Assessment Drawer */}
      <NewAssessmentDrawer />

      {/* Global Toast */}
      {toast && (
        <div
          role={toast.variant === "error" ? "alert" : "status"}
          aria-live={toast.variant === "error" ? "assertive" : "polite"}
          className={`fixed top-16 sm:top-20 left-3 right-3 sm:left-auto sm:right-6 z-50 sm:w-full sm:max-w-105 rounded-xl px-4 py-3.5 shadow-lg flex items-start gap-3 border ${
            toast.variant === "error" ? "bg-danger-soft border-danger/30 text-on-danger-soft" : "bg-surface border-border text-on-surface"
          }`}
        >
          {toast.variant === "success" && <CheckCircle2 className="w-5 h-5 text-success shrink-0 mt-0.5" />}
          {toast.variant === "error" && <AlertCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" />}
          {toast.variant === "info" && <Info className="w-5 h-5 text-info shrink-0 mt-0.5" />}
          <p className="flex-1 text-[13px] font-medium leading-5 text-pretty">{toast.message}</p>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Tutup notifikasi"
            className={`inline-flex items-center justify-center w-6 h-6 rounded shrink-0 transition-colors ${
              toast.variant === "error" ? "text-on-danger-soft/80 hover:text-on-danger-soft hover:bg-danger/10" : "text-on-surface-muted hover:text-on-surface hover:bg-surface-muted"
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
