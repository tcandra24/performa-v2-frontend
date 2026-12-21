"use client";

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
  ClipboardCheck,
  ClipboardList,
  UsersRound,
  KeyRound,
  Shield,
  Info,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Ruler,
  Search,
  ShieldCheck,
  Target,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { usePerforma } from "@/context/PerformaContext";
import { NewAssessmentDrawer } from "./NewAssessmentDrawer";
import { AvatarCircle } from "./StatusBadge";

import Image from "next/image";

interface AppShellProps {
  breadcrumbs?: { label: string; href?: string }[];
  children: React.ReactNode;
}

export function AppShell({ breadcrumbs, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    hydrated,
    currentUser,
    logout,
    selectedPeriod,
    setSelectedPeriod,
    globalSearch,
    setGlobalSearch,
    sidebarCollapsed,
    setSidebarCollapsed,
    getPendingApprovalsForUser,
    assessments,
    getEmployee,
    notifications,
    markAllNotificationsRead,
    toast,
    dismissToast,
    resetDemoData,
  } = usePerforma();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hydrated && !currentUser) {
      router.replace("/login");
    }
  }, [hydrated, currentUser, router]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const pendingApprovals = useMemo(() => {
    if (!currentUser) return [];
    return getPendingApprovalsForUser(currentUser.id);
  }, [currentUser, getPendingApprovalsForUser]);

  const unreadNotifs = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return assessments
      .map((a) => ({ assessment: a, employee: getEmployee(a.employeeId) }))
      .filter(({ assessment, employee }) => employee && (employee.name.toLowerCase().includes(q) || employee.departmentName.toLowerCase().includes(q) || assessment.periodLabel.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [globalSearch, assessments, getEmployee]);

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

  const navSections: Array<{
    title: string | null;
    items: Array<{
      href: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      match: (p: string) => boolean;
    }>;
  }> = [
    {
      title: null,
      items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard, match: (p: string) => p === "/" }],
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
      title: "STRUKTUR ORGANISASI",
      items: [
        {
          href: "/structural-chart",
          label: "Bagan Struktur",
          icon: Network,
          match: (p: string) => p === "/structural-chart",
        },
        {
          href: "/assess-permission",
          label: "Izin Menilai",
          icon: ShieldCheck,
          match: (p: string) => p === "/assess-permission",
        },
      ],
    },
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
      title: "PENGATURAN",
      items: [
        { href: "/setting/users", label: "Pengguna", icon: UsersRound, match: (p: string) => p === "/setting/users" },
        { href: "/setting/roles", label: "Role", icon: Shield, match: (p: string) => p === "/setting/roles" },
        { href: "/setting/permissions", label: "Pengguna", icon: KeyRound, match: (p: string) => p === "/setting/permissions" },
      ],
    },
  ];

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col justify-between h-full">
      <div>
        {/* Brand Header */}
        <div className="h-16 px-4 border-b border-border flex items-center justify-between gap-2">
          <Link href="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2.5 min-w-0">
            <Image src="/favicon.png" alt="Performa Fuboru Indonesia" width={32} height={32} className="rounded-lg" />
            {(!sidebarCollapsed || isMobile) && <span className="text-[16px] font-semibold tracking-tight text-on-surface whitespace-nowrap">Performa</span>}
          </Link>
          {isMobile ? (
            <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Tutup menu" className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-muted">
              <X className="w-4.5 h-4.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors shrink-0"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4.5 h-4.5" /> : <PanelLeftClose className="w-4.5 h-4.5" />}
            </button>
          )}
        </div>

        {/* Navigation Menu */}
        <nav aria-label="Navigasi utama" className="p-3 flex flex-col gap-5">
          {navSections.map((section, idx) => (
            <div key={idx} className="flex flex-col gap-1">
              {section.title && (!sidebarCollapsed || isMobile) && <p className="px-3 pb-1 text-[11px] font-semibold tracking-[0.4px] uppercase text-on-surface-muted">{section.title}</p>}
              {section.items.map((item) => {
                const active = item.match(pathname);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    title={sidebarCollapsed && !isMobile ? item.label : undefined}
                    className={`relative flex items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
                      active ? "bg-primary-soft text-primary" : "text-on-surface-subtle hover:bg-surface-subtle hover:text-on-surface"
                    }`}
                  >
                    {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-primary" aria-hidden="true" />}
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-5 h-5 shrink-0" />
                      {(!sidebarCollapsed || isMobile) && <span className="text-[14px] font-medium truncate">{item.label}</span>}
                    </span>
                    {typeof item.badge === "number" && (!sidebarCollapsed || isMobile) && (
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
      </div>

      {/* Bottom User Card */}
      <div className="p-3 border-t border-border">
        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface-subtle">
          <div className="flex items-center gap-2.5 min-w-0">
            <AvatarCircle initials={currentUser.initials} tone={currentUser.avatarTone} size="md" />
            {(!sidebarCollapsed || isMobile) && (
              <div className="flex flex-col min-w-0">
                <span className="text-[14px] font-semibold text-on-surface truncate">{currentUser.name}</span>
                <span className="text-[12px] text-on-surface-muted truncate">{currentUser.roleLabel}</span>
              </div>
            )}
          </div>
          {(!sidebarCollapsed || isMobile) && (
            <button type="button" onClick={handleLogout} aria-label="Keluar" title="Keluar" className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-muted hover:text-danger hover:bg-danger-soft transition-colors shrink-0">
              <LogOut className="w-4.5 h-4.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex w-full bg-background overflow-x-clip">
      {/* Desktop Left Sidebar */}
      <aside className={`hidden lg:flex flex-col shrink-0 min-h-screen bg-surface border-r border-border transition-[width] duration-200 ${sidebarCollapsed ? "w-18" : "w-66"}`}>{sidebarContent(false)}</aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 bg-on-surface/40" aria-hidden="true" />
          <aside className="relative z-10 w-66 max-w-[85vw] h-dvh overflow-y-auto bg-surface border-r border-border flex flex-col">{sidebarContent(true)}</aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Bar */}
        <header className="h-14 sm:h-16 bg-surface border-b border-border px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka navigasi"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border text-on-surface-subtle hover:bg-surface-subtle shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              {(breadcrumbs || [{ label: "Performa", href: "/" }, { label: "Dashboard" }]).map((crumb, idx, arr) => {
                const isLast = idx === arr.length - 1;
                return (
                  <React.Fragment key={idx}>
                    {idx > 0 && <ChevronRight className="hidden sm:inline-block w-4 h-4 text-on-surface-muted shrink-0" />}
                    {crumb.href && !isLast ? (
                      <Link href={crumb.href} className="hidden sm:inline text-[12px] font-medium text-on-surface-muted hover:text-on-surface transition-colors whitespace-nowrap">
                        {crumb.label}
                      </Link>
                    ) : !isLast ? (
                      <span className="hidden sm:inline text-[12px] font-medium text-on-surface-muted whitespace-nowrap">{crumb.label}</span>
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
                            router.push(`/penilaian/${assessment.id}`);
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

            {/* Period Selector */}
            <div className="relative">
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                aria-label="Pilih periode penilaian"
                className="appearance-none pl-2.5 pr-7 sm:pl-3 sm:pr-8 py-1.5 rounded-lg border border-border bg-surface text-[12px] sm:text-[14px] font-medium text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 cursor-pointer"
              >
                <option value="Maret 2026">Maret 2026</option>
                <option value="Februari 2026">Februari 2026</option>
                <option value="Januari 2026">Januari 2026</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-on-surface-muted absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi"
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border bg-surface text-on-surface-subtle hover:bg-surface-subtle hover:text-on-surface transition-colors"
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
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          if (n.assessmentId) router.push(`/penilaian/${n.assessmentId}`);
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
                  </div>

                  <div className="p-2 flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setUserMenuOpen(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg flex items-center gap-2 text-[13px] text-on-surface-subtle hover:bg-surface-subtle transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Reset Data Demo</span>
                    </button>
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
                        router.push(`/penilaian/${assessment.id}`);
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
        {children}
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
