"use client";

import { useAppModules } from "@/hooks/use-app-modules";
import React, { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Home, LayoutGrid, Search } from "lucide-react";
import { DEFAULT_RECENT_MODULE_IDS, type AppModuleDefinition, type ModuleId, RECENT_MODULES_STORAGE_KEY, readRecentModuleIds, recordRecentModuleId } from "@/lib/modules";

const recentListeners = new Set<() => void>();
let cachedRecentKey = "";
let cachedRecentSnapshot: ModuleId[] = DEFAULT_RECENT_MODULE_IDS;

function subscribeRecentModules(callback: () => void) {
  recentListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === RECENT_MODULES_STORAGE_KEY) {
      cachedRecentKey = "";
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    recentListeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getRecentModulesSnapshot(): ModuleId[] {
  if (typeof window === "undefined") return DEFAULT_RECENT_MODULE_IDS;
  try {
    const raw = window.localStorage.getItem(RECENT_MODULES_STORAGE_KEY) ?? "";
    if (raw === cachedRecentKey) return cachedRecentSnapshot;
    cachedRecentKey = raw;
    cachedRecentSnapshot = readRecentModuleIds();
    return cachedRecentSnapshot;
  } catch {
    return DEFAULT_RECENT_MODULE_IDS;
  }
}

function getRecentModulesServerSnapshot(): ModuleId[] {
  return DEFAULT_RECENT_MODULE_IDS;
}

export function useRecentModuleIds() {
  const recentIds = useSyncExternalStore(subscribeRecentModules, getRecentModulesSnapshot, getRecentModulesServerSnapshot);

  const trackModuleVisit = (id: ModuleId) => {
    const next = recordRecentModuleId(id);
    cachedRecentKey = JSON.stringify(next);
    cachedRecentSnapshot = next;
    recentListeners.forEach((cb) => cb());
  };

  return { recentIds, trackModuleVisit };
}

function filterModules(modules: AppModuleDefinition[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return modules;
  return modules.filter((m) => m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q) || m.cardDescription.toLowerCase().includes(q));
}

interface SwitcherListBodyProps {
  activeModuleId: ModuleId;
  query: string;
  onQueryChange: (q: string) => void;
  onSelect: (mod: AppModuleDefinition) => void;
  onHomeClick: () => void;
  compact?: boolean;
  includeAllOnSearch?: boolean;
}

function SwitcherListBody({ activeModuleId, query, onQueryChange, onSelect, onHomeClick, compact = false, includeAllOnSearch = true }: SwitcherListBodyProps) {
  const modules = useAppModules();
  const baseModules = useMemo(() => {
    if (includeAllOnSearch && query.trim().length > 0) {
      return modules;
    }
    return modules.filter((m) => m.showInSwitcher);
  }, [modules, query, includeAllOnSearch]);

  const filtered = useMemo(() => filterModules(baseModules, query), [baseModules, query]);
  const mainMods = filtered.filter((m) => m.group === "modul");
  const adminMods = filtered.filter((m) => m.group === "administrasi");

  const renderRow = (mod: AppModuleDefinition) => {
    const Icon = mod.icon;
    const isActive = mod.id === activeModuleId;
    const desc = compact ? mod.shortDescription : mod.description;

    if (mod.disabled || !mod.href) {
      return (
        <div key={mod.id} aria-disabled="true" className="min-h-14 px-2.5 py-2 rounded-lg bg-surface-subtle flex items-center justify-between gap-2.5 cursor-not-allowed">
          <span className="flex items-center gap-3 min-w-0">
            <span className={`w-10 h-10 rounded-lg ${mod.softTileClass} opacity-75 flex items-center justify-center shrink-0`}>
              <Icon className="w-5 h-5" />
            </span>
            <span className="flex flex-col min-w-0">
              <span className="text-[14px] font-semibold text-on-surface-subtle leading-tight truncate">{mod.name}</span>
              <span className="text-[12px] text-on-surface-muted truncate">{desc}</span>
            </span>
          </span>
          {mod.badge && <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${mod.badge.tone === "warning" ? "bg-warning-soft text-on-warning-soft" : "bg-surface-muted text-on-surface-subtle"}`}>{mod.badge.label}</span>}
        </div>
      );
    }

    return (
      <Link
        key={mod.id}
        href={mod.href}
        onClick={() => onSelect(mod)}
        aria-current={isActive ? "page" : undefined}
        className={`min-h-14 px-2.5 py-2 rounded-lg flex items-center justify-between gap-2.5 transition-colors ${isActive ? "bg-primary-soft" : "hover:bg-surface-subtle"}`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${isActive ? mod.activeRowTileClass : mod.softTileClass}`}>
            <Icon className="w-5 h-5" />
          </span>
          <span className="flex flex-col min-w-0">
            <span className="text-[14px] font-semibold text-on-surface leading-tight truncate">{mod.name}</span>
            <span className={`text-[12px] truncate ${isActive ? "text-on-surface-subtle" : "text-on-surface-muted"}`}>{desc}</span>
          </span>
        </span>
        {isActive ? (
          <Check className="w-4.5 h-4.5 text-primary shrink-0" />
        ) : mod.badge ? (
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${mod.badge.tone === "warning" ? "bg-warning-soft text-on-warning-soft" : "bg-surface-muted text-on-surface-subtle"}`}>{mod.badge.label}</span>
        ) : null}
      </Link>
    );
  };

  return (
    <>
      {/* Header row */}
      <div className={`px-4 ${compact ? "pt-3 pb-2" : "pt-3.5 pb-2.5"} flex items-center justify-between gap-2`}>
        <span className="text-[11px] font-semibold tracking-[0.4px] uppercase text-on-surface-muted">PILIH MODUL</span>
        <Link href="/home" onClick={onHomeClick} className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:text-primary-hover transition-colors">
          <Home className="w-3.5 h-3.5" />
          <span>Beranda</span>
        </Link>
      </div>

      {/* Search */}
      <div className={`px-3 ${compact ? "pb-2.5" : "pb-3"}`}>
        <div className="relative">
          <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Cari modul..."
            aria-label="Cari modul"
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border-0 bg-surface-muted text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:bg-surface focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      {/* Grouped Rows */}
      <div className="max-h-95 overflow-y-auto">
        {mainMods.length > 0 && (
          <div className="px-2 pb-2 flex flex-col gap-0.5">
            <p className="px-2 py-1 text-[11px] font-semibold tracking-[0.4px] text-on-surface-muted">Modul</p>
            {mainMods.map(renderRow)}
          </div>
        )}

        {adminMods.length > 0 && (
          <div className={`px-2 pb-2 pt-1 ${mainMods.length > 0 ? "border-t border-border" : ""} flex flex-col gap-0.5`}>
            <p className="px-2 py-1 text-[11px] font-semibold tracking-[0.4px] text-on-surface-muted">Administrasi</p>
            {adminMods.map(renderRow)}
          </div>
        )}

        {mainMods.length === 0 && adminMods.length === 0 && <div className="px-4 py-6 text-center text-[13px] text-on-surface-muted">Tidak ada modul yang cocok dengan &ldquo;{query}&rdquo;.</div>}
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 bg-surface-subtle border-t border-border">
        <p className="text-[12px] text-on-surface-muted">Modul lain akan ditambahkan di sini.</p>
      </div>
    </>
  );
}

interface SidebarModulePopoverProps {
  open: boolean;
  collapsed: boolean;
  activeModuleId: ModuleId;
  onClose: () => void;
}

export function SidebarModulePopover({ open, collapsed, activeModuleId, onClose }: SidebarModulePopoverProps) {
  const [query, setQuery] = useState("");
  const { trackModuleVisit } = useRecentModuleIds();

  const handleSelect = (mod: AppModuleDefinition) => {
    trackModuleVisit(mod.id);
    setQuery("");
    onClose();
  };

  const handleHomeClick = () => {
    setQuery("");
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label="Pilih Modul"
          initial={{ opacity: 0, y: collapsed ? 0 : -6, x: collapsed ? -6 : 0, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
          exit={{ opacity: 0, y: collapsed ? 0 : -6, x: collapsed ? -6 : 0, scale: 0.98 }}
          transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          className={collapsed ? "absolute left-full ml-3 top-2 w-80 bg-surface border border-border rounded-xl shadow-xl z-50" : "absolute left-3 top-full mt-2 w-80 bg-surface border border-border rounded-xl shadow-xl z-50 overflow-hidden"}
        >
          {collapsed && <span aria-hidden="true" className="absolute -left-1.5 top-4 w-3 h-3 rotate-45 bg-surface border-l border-b border-border" />}
          <div className={collapsed ? "rounded-xl overflow-hidden bg-surface relative" : "bg-surface relative"}>
            <SwitcherListBody activeModuleId={activeModuleId} query={query} onQueryChange={setQuery} onSelect={handleSelect} onHomeClick={handleHomeClick} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface MobileModuleListProps {
  activeModuleId: ModuleId;
  onSelectComplete: () => void;
}

export function MobileModuleList({ activeModuleId, onSelectComplete }: MobileModuleListProps) {
  const [query, setQuery] = useState("");
  const { trackModuleVisit } = useRecentModuleIds();

  return (
    <div className="border-b border-border bg-surface">
      <SwitcherListBody
        activeModuleId={activeModuleId}
        query={query}
        onQueryChange={setQuery}
        compact
        onSelect={(mod) => {
          trackModuleVisit(mod.id);
          setQuery("");
          onSelectComplete();
        }}
        onHomeClick={() => {
          setQuery("");
          onSelectComplete();
        }}
      />
    </div>
  );
}

interface TopBarModuleLauncherProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  activeModuleId: ModuleId;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

export function TopBarModuleLauncher({ open, onToggle, onClose, activeModuleId, containerRef }: TopBarModuleLauncherProps) {
  const [query, setQuery] = useState("");
  const { recentIds, trackModuleVisit } = useRecentModuleIds();
  const modules = useAppModules();

  const recentModules = useMemo(() => {
    return recentIds.map((id) => modules.find((m) => m.id === id)).filter((m): m is AppModuleDefinition => Boolean(m && !m.disabled && m.href));
  }, [modules, recentIds]);

  const filtered = useMemo(() => filterModules(modules, query), [modules, query]);
  const mainMods = filtered.filter((m) => m.group === "modul");
  const adminMods = filtered.filter((m) => m.group === "administrasi");
  const showRecent = query.trim().length === 0 && recentModules.length > 0;

  const renderTile = (mod: AppModuleDefinition) => {
    const Icon = mod.icon;
    const isActive = mod.id === activeModuleId;

    if (mod.disabled || !mod.href) {
      return (
        <div key={mod.id} aria-disabled="true" className="w-full py-2.5 px-1.5 rounded-lg bg-surface-subtle/60 flex flex-col items-center gap-1.5 text-center cursor-not-allowed">
          <span className={`w-12 h-12 rounded-xl ${mod.softTileClass} opacity-60 flex items-center justify-center shrink-0`}>
            <Icon className="w-6 h-6" />
          </span>
          <span className="text-[12px] font-medium text-on-surface-subtle leading-tight">{mod.name}</span>
          {mod.badge && <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[10px] font-semibold leading-none">{mod.badge.label}</span>}
        </div>
      );
    }

    return (
      <Link
        key={mod.id}
        href={mod.href}
        onClick={() => {
          trackModuleVisit(mod.id);
          setQuery("");
          onClose();
        }}
        aria-current={isActive ? "page" : undefined}
        className={`w-full py-2.5 px-1.5 rounded-lg flex flex-col items-center gap-1.5 text-center transition-colors ${isActive ? "bg-primary-soft/40 ring-2 ring-primary/40" : "hover:bg-surface-subtle"}`}
      >
        <span className={`w-12 h-12 rounded-xl ${mod.softTileClass} flex items-center justify-center shrink-0`}>
          <Icon className="w-6 h-6" />
        </span>
        <span className="text-[12px] font-medium text-on-surface leading-tight">{mod.name}</span>
      </Link>
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-label="Modul"
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`h-9 px-2 sm:px-2.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
          open ? "bg-primary-soft text-on-primary-soft ring-2 ring-primary/30" : "border border-border bg-surface text-on-surface-subtle hover:bg-surface-subtle hover:text-on-surface"
        }`}
      >
        <LayoutGrid className="w-4.5 h-4.5 sm:w-5 sm:h-5 shrink-0" />
        <span className="hidden sm:inline text-[12px] font-medium">Modul</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Pemilih Modul"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            className="fixed left-3 right-3 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-90 bg-surface border border-border rounded-xl z-40 overflow-hidden shadow-[0_16px_36px_-8px_rgba(15,23,42,0.16),0_4px_12px_rgba(15,23,42,0.06)]"
          >
            {/* Search Field */}
            <div className="p-4 pb-3 border-b border-border">
              <div className="relative">
                <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari modul..."
                  aria-label="Cari modul"
                  className="w-full pl-9 pr-3 py-1.5 rounded-full border-0 bg-surface-muted text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:bg-surface focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            {/* Sections */}
            <div className="p-4 flex flex-col gap-4 max-h-[min(540px,calc(100dvh-11rem))] overflow-y-auto">
              {showRecent && (
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">TERAKHIR DIBUKA</p>
                  <div className="grid grid-cols-3 gap-2">{recentModules.map(renderTile)}</div>
                </div>
              )}

              {mainMods.length > 0 && (
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">MODUL</p>
                  <div className="grid grid-cols-3 gap-2">{mainMods.map(renderTile)}</div>
                </div>
              )}

              {adminMods.length > 0 && (
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">ADMINISTRASI</p>
                  <div className="grid grid-cols-3 gap-2">{adminMods.map(renderTile)}</div>
                </div>
              )}

              {mainMods.length === 0 && adminMods.length === 0 && <p className="py-6 text-center text-[13px] text-on-surface-muted">Tidak ada modul untuk &ldquo;{query}&rdquo;.</p>}
            </div>

            {/* Footer Link */}
            <div className="px-4 py-3 border-t border-border bg-surface-subtle flex items-center justify-center">
              <Link
                href="/home"
                onClick={() => {
                  setQuery("");
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary hover:underline"
              >
                <span>Lihat semua modul</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
