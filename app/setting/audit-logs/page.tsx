"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Eye, Search, SearchX, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useDebounced } from "@/hooks/use-debounced";
import { usePaginated } from "@/hooks/use-paginated";
import { ACTION_LABELS, mapAuditLog, OBJECT_LABELS, type ActorTone, type ApiAuditLog, type AuditEntry } from "@/lib/api/audit";
import { errorMessage } from "@/lib/errors";
import { pageWindow } from "@/lib/pagination";
import { qk } from "@/lib/query-keys";

import { LoadingSkeleton } from "@/components/LoadingSkeleton";

const PAGE_SIZE = 15;
const EMPTY_FILTERS = { search: "", event: "", subject: "", from: "", to: "" };
const NO_ENTRIES: AuditEntry[] = [];
const HEADERS = ["Waktu", "Pelaku", "Aksi", "Jenis", "Objek"];

const HEAD_ROW = "border-b border-border bg-surface-subtle text-[12px] font-semibold uppercase tracking-wider text-on-surface-muted";
const SELECT = "h-10 pl-3 pr-8 rounded-lg border border-border bg-surface text-[13px] sm:text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 cursor-pointer";
const DATE = "flex-1 sm:flex-none h-10 px-3 rounded-lg border border-border bg-surface text-[13px] sm:text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const PAGE_NAV =
  "inline-flex items-center gap-1 h-8 px-2.5 sm:px-3 rounded-lg border border-border bg-surface text-on-surface hover:bg-surface-muted disabled:text-on-surface-muted disabled:opacity-50 disabled:hover:bg-surface disabled:cursor-not-allowed transition-colors cursor-pointer";

const AVATAR_CLASS: Record<ActorTone, string> = {
  primary: "bg-primary-soft text-on-primary-soft",
  slate: "bg-slate-soft text-on-slate-soft",
  warning: "bg-warning-soft text-on-warning-soft",
  info: "bg-info-soft text-on-info-soft",
  success: "bg-success-soft text-on-success-soft",
  danger: "bg-danger-soft text-on-danger-soft",
};

function actionBadgeClass(event: string): string {
  if (event === "created" || event === "restored") return "bg-success-soft text-on-success-soft";
  if (event === "updated") return "bg-info-soft text-on-info-soft";
  if (event === "deleted") return "bg-danger-soft text-on-danger-soft";
  if (event === "login_failed" || event.startsWith("password_")) return "bg-warning-soft text-on-warning-soft";
  return "bg-surface-muted text-on-surface-subtle";
}

function ActionBadge({ entry, small }: { entry: AuditEntry; small?: boolean }) {
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-medium shrink-0 ${small ? "text-[11px]" : "text-[12px]"} ${actionBadgeClass(entry.event)}`}>{entry.actionLabel}</span>;
}

function Avatar({ entry, small }: { entry: AuditEntry; small?: boolean }) {
  return <span className={`rounded-full flex items-center justify-center font-semibold shrink-0 ${small ? "w-6 h-6 text-[10px]" : "w-7 h-7 text-[11px]"} ${AVATAR_CLASS[entry.actorTone]}`}>{entry.actorInitials}</span>;
}

function DiffValue({ value }: { value: string | string[] }) {
  if (!Array.isArray(value)) return <span className="wrap-break-words">{value}</span>;
  if (value.length === 0) return <span className="opacity-70">—</span>;
  return (
    <div className="flex flex-col gap-1 font-mono text-[12px]">
      {value.map((item, i) => (
        <span key={`${item}-${i}`} className="break-all">
          {item}
        </span>
      ))}
    </div>
  );
}

function DetailDrawer({ entry, onClose }: { entry: AuditEntry; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onClick={onClose} aria-hidden="true" className="fixed inset-0 bg-on-surface/40 dark:bg-black/60" />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label="Detail Perubahan"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 360, damping: 36 }}
        className="relative z-10 w-full sm:w-160 max-w-full h-dvh bg-surface border-l border-border flex flex-col shadow-2xl"
      >
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-border flex items-start justify-between gap-4 shrink-0">
          <div className="flex flex-col gap-1 min-w-0">
            <h2 className="text-[18px] font-semibold text-on-surface">Detail Perubahan</h2>
            <p className="text-[13px] sm:text-[14px] text-on-surface-subtle wrap-break-words">
              {entry.objectName} · <span className="tabular-nums text-on-surface-muted">{entry.displayTime}</span>
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup panel" className="w-8 h-8 rounded-lg hover:bg-surface-muted flex items-center justify-center text-on-surface-muted hover:text-on-surface shrink-0 transition-colors cursor-pointer">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-6 flex flex-col gap-5 overflow-y-auto flex-1 min-h-0">
          <div className="px-4 py-3 rounded-lg border border-border bg-surface-subtle flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-[14px]">
              <ActionBadge entry={entry} />
              <span className="text-on-surface-subtle">
                oleh <strong className="font-semibold text-on-surface">{entry.actorName}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-on-surface-muted">IP:</span>
              <span className="font-mono text-[12px] px-2.5 py-1 rounded-md bg-surface border border-border text-on-surface">{entry.ipAddress}</span>
            </div>
          </div>

          {entry.changes.length === 0 ? (
            <p className="text-[13px] text-on-surface-muted">Kejadian ini tidak mengubah nilai data.</p>
          ) : (
            <div className="border border-border rounded-lg overflow-x-auto shrink-0">
              <table className="w-full text-left border-collapse text-[13px] min-w-110">
                <thead>
                  <tr className={HEAD_ROW}>
                    <th scope="col" className="py-2.5 px-3.5 w-35">
                      Kolom
                    </th>
                    <th scope="col" className="py-2.5 px-3.5">
                      Sebelum
                    </th>
                    <th scope="col" className="py-2.5 px-3.5">
                      Sesudah
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {entry.changes.map((diff) => (
                    <tr key={diff.column}>
                      <td className="py-3 px-3.5 font-mono text-[12px] font-medium text-on-surface align-top">{diff.column}</td>
                      <td className="py-3 px-3.5 bg-danger-soft/50 text-on-danger-soft align-top">
                        <DiffValue value={diff.before} />
                      </td>
                      <td className="py-3 px-3.5 bg-success-soft/50 text-on-success-soft align-top">
                        <DiffValue value={diff.after} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-4 border-t border-border bg-surface flex justify-end shrink-0">
          <button type="button" onClick={onClose} className="h-10 px-4 rounded-lg border border-border bg-surface hover:bg-surface-muted text-[14px] font-medium text-on-surface transition-colors cursor-pointer">
            Tutup
          </button>
        </div>
      </motion.aside>
    </div>
  );
}

function AuditContent() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditEntry | null>(null);
  const search = useDebounced(filters.search.trim());

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  // pencarian, filter, dan paginasi dikerjakan server
  const params = {
    page,
    per_page: PAGE_SIZE,
    search: search || undefined,
    event: filters.event || undefined,
    subject: filters.subject || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
  };
  const logsQ = usePaginated<ApiAuditLog, AuditEntry>(qk.setting("audit-logs", params), "/setting/audit-logs", params, mapAuditLog);

  const entries = logsQ.data?.rows ?? NO_ENTRIES;
  const total = logsQ.data?.total ?? 0;
  const totalPages = logsQ.data?.lastPage ?? 1;
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);
  const hasActiveFilters = Object.values(filters).some((v) => v.trim() !== "");

  const set = (key: keyof typeof EMPTY_FILTERS) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };
  const reset = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  return (
    <>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-6 w-full">
        <div className="flex flex-col gap-1">
          <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold text-on-surface">Audit Log</h1>
          <p className="text-[14px] text-on-surface-muted">Siapa mengubah apa, dan kapan</p>
        </div>

        <section aria-label="Filter audit log" className="bg-surface border border-border rounded-xl p-3.5 sm:p-4 card-shadow">
          <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3">
            <div className="relative flex-1 min-w-50">
              <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={filters.search}
                onChange={set("search")}
                placeholder="Cari objek atau pelaku"
                aria-label="Cari objek atau pelaku"
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-border bg-surface-subtle text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:bg-surface focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
              <select value={filters.event} onChange={set("event")} aria-label="Filter aksi" className={SELECT}>
                <option value="">Semua Aksi</option>
                {Object.entries(ACTION_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select value={filters.subject} onChange={set("subject")} aria-label="Filter objek" className={SELECT}>
                <option value="">Semua Objek</option>
                {Object.entries(OBJECT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              {(
                [
                  ["from", "Dari"],
                  ["to", "Sampai"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center gap-2 flex-1 sm:flex-none">
                  <label htmlFor={`audit-date-${key}`} className="text-[12px] font-medium text-on-surface-muted w-12 sm:w-auto shrink-0">
                    {label}
                  </label>
                  <input id={`audit-date-${key}`} type="date" value={filters[key]} onChange={set(key)} className={DATE} />
                </div>
              ))}
              <button
                type="button"
                onClick={reset}
                className={`self-start sm:self-auto h-10 px-3 rounded-lg text-[14px] font-medium transition-colors cursor-pointer ${hasActiveFilters ? "text-primary hover:bg-primary-soft" : "text-on-surface-muted hover:text-on-surface hover:bg-surface-muted"}`}
              >
                Reset
              </button>
            </div>
          </div>
        </section>

        {logsQ.error && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {errorMessage(logsQ.error)}
          </div>
        )}

        {logsQ.isPending || logsQ.isPlaceholderData ? (
          <LoadingSkeleton />
        ) : total === 0 ? (
          !logsQ.error && (
            <section aria-label="Daftar catatan audit kosong" className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
              <div className="px-6 py-16 sm:py-20 flex flex-col items-center text-center gap-3">
                <span className="w-12 h-12 rounded-full bg-surface-muted text-on-surface-muted flex items-center justify-center">
                  <SearchX className="w-6 h-6" aria-hidden="true" />
                </span>
                <h2 className="text-[16px] font-semibold text-on-surface">Belum ada catatan yang cocok.</h2>
                <p className="text-[14px] text-on-surface-muted max-w-md">Coba ubah kata kunci pencarian atau atur ulang filter tanggal dan jenis aksi.</p>
                <button type="button" onClick={reset} className="mt-2 h-9 px-4 rounded-lg border border-border bg-surface hover:bg-surface-muted text-[14px] font-medium text-primary transition-colors cursor-pointer">
                  Reset filter
                </button>
              </div>
            </section>
          )
        ) : (
          <section aria-label="Daftar catatan audit" className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className={HEAD_ROW}>
                    {HEADERS.map((h) => (
                      <th key={h} scope="col" className="py-3 px-4 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                    <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">
                      Detail
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[14px]">
                  {entries.map((entry) => (
                    <tr key={entry.id} className={`transition-colors ${selected?.id === entry.id ? "bg-primary-soft/45" : "hover:bg-surface-subtle/80"}`}>
                      <td className="py-3.5 px-4 text-[13px] text-on-surface-muted tabular-nums whitespace-nowrap">{entry.displayTime}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <Avatar entry={entry} />
                          <span className={`font-medium ${entry.actorTone === "warning" ? "text-on-surface-muted" : "text-on-surface"}`}>{entry.actorName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <ActionBadge entry={entry} />
                      </td>
                      <td className="py-3.5 px-4 text-on-surface-subtle whitespace-nowrap">{entry.objectType}</td>
                      <td className="py-3.5 px-4 font-medium text-on-surface">{entry.objectName}</td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelected(entry)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-muted text-[13px] font-medium text-primary transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Lihat</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-border">
              {entries.map((entry) => (
                <div key={entry.id} className={`p-4 flex flex-col gap-2.5 transition-colors ${selected?.id === entry.id ? "bg-primary-soft/45" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ActionBadge entry={entry} small />
                      <span className="text-[12px] text-on-surface-muted truncate">{entry.objectType}</span>
                    </div>
                    <span className="text-[11px] text-on-surface-muted tabular-nums shrink-0">{entry.displayTime}</span>
                  </div>
                  <p className="text-[14px] font-medium text-on-surface wrap-break-words">{entry.objectName}</p>
                  <div className="flex items-center justify-between gap-3 pt-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar entry={entry} small />
                      <span className="text-[13px] text-on-surface-subtle truncate">{entry.actorName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected(entry)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-surface hover:bg-surface-muted text-[12px] font-medium text-primary shrink-0 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Lihat</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-4 py-3 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-3 text-[13px]">
              <p className="text-on-surface-muted tabular-nums">
                {rangeStart}-{rangeEnd} dari {total}
              </p>
              <nav aria-label="Navigasi halaman" className="flex items-center gap-1.5">
                <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Halaman sebelumnya" className={PAGE_NAV}>
                  <ChevronLeft className="w-4 h-4 sm:hidden" aria-hidden="true" />
                  <span className="hidden sm:inline">Sebelumnya</span>
                </button>
                {pageWindow(page, totalPages).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    aria-current={n === page ? "page" : undefined}
                    className={`w-8 h-8 rounded-lg tabular-nums transition-colors cursor-pointer ${n === page ? "bg-primary text-on-primary font-semibold" : "border border-border bg-surface hover:bg-surface-muted text-on-surface"}`}
                  >
                    {n}
                  </button>
                ))}
                <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} aria-label="Halaman berikutnya" className={PAGE_NAV}>
                  <span className="hidden sm:inline">Berikutnya</span>
                  <ChevronRight className="w-4 h-4 sm:hidden" aria-hidden="true" />
                </button>
              </nav>
            </div>
          </section>
        )}
      </main>

      <AnimatePresence>{selected && <DetailDrawer entry={selected} onClose={() => setSelected(null)} />}</AnimatePresence>
    </>
  );
}

export default function AuditLogPage() {
  return (
    <AppShell breadcrumbs={[{ label: "Pengaturan", href: "/setting/users" }, { label: "Audit Log" }]}>
      <AuditContent />
    </AppShell>
  );
}
