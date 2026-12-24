"use client";

import { Can } from "@/components/Can";
import { useCurrentMonth } from "@/hooks/use-current-period";
import React, { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, Eye, MoreVertical, Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AvatarCircle, ScorePill, StatusBadge } from "@/components/StatusBadge";
import { FloatingMenu } from "@/components/FloatingMenu";
import { usePerforma } from "@/context/PerformaContext";
import { areaHooks } from "@/hooks/use-master";
import { NO_ASSESSMENTS, assessmentPdfUrl, useAssessmentActions, useAssessments } from "@/hooks/use-assessments";
import { MONTH_NAMES, isAssessmentStatus, monthNumber } from "@/lib/api/assessments";
import type { Area } from "@/lib/types";

const NO_AREAS: Area[] = [];
const THIS_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [THIS_YEAR, THIS_YEAR - 1, THIS_YEAR - 2];

function PenilaianListContent({ initialStatus }: { initialStatus: string }) {
  const router = useRouter();
  const { openNewAssessmentDrawer } = usePerforma();
  const areas = areaHooks.useList().data ?? NO_AREAS;
  const { deleteAssessment } = useAssessmentActions();

  const [search, setSearch] = useState("");
  const [pickedMonth, setMonthFilter] = useState<string | null>(null);
  const currentMonth = useCurrentMonth();
  const monthFilter = pickedMonth ?? currentMonth;
  const [yearFilter, setYearFilter] = useState(String(THIS_YEAR));
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [areaFilter, setAreaFilter] = useState("semua");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  // bulan, tahun, dan status disaring di server; pencarian & area di klien
  const assessmentsQ = useAssessments({
    month: monthNumber(monthFilter) || undefined,
    year: yearFilter === "semua" ? undefined : Number(yearFilter),
    status: isAssessmentStatus(statusFilter) ? statusFilter : undefined,
  });
  const assessments = assessmentsQ.data ?? NO_ASSESSMENTS;

  const filtered = useMemo(() => {
    return assessments.filter((a) => {
      const emp = a.employee;
      if (!emp) return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matches = emp.name.toLowerCase().includes(q) || emp.departmentName.toLowerCase().includes(q) || a.evaluatorName.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (monthFilter && monthFilter !== "semua" && a.periodMonth !== monthFilter) return false;
      if (yearFilter !== "semua" && String(a.periodYear) !== yearFilter) return false;
      if (statusFilter !== "semua" && a.status !== statusFilter) return false;
      if (areaFilter !== "semua" && emp.areaName !== areaFilter) return false;

      return true;
    });
  }, [assessments, search, monthFilter, yearFilter, statusFilter, areaFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleResetFilters = () => {
    setSearch("");
    setMonthFilter("semua");
    setYearFilter("semua");
    setStatusFilter("semua");
    setAreaFilter("semua");
    setPage(1);
  };

  return (
    <AppShell breadcrumbs={[{ label: "Performa", href: "/" }, { label: "Daftar Penilaian" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {assessmentsQ.isPending && (
          <p role="status" className="text-[13px] text-on-surface-muted">
            Memuat penilaian...
          </p>
        )}
        {assessmentsQ.isError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat penilaian: {assessmentsQ.error.message}
          </div>
        )}

        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">Daftar Penilaian</h1>
            <p className="text-[13px] sm:text-[14px] leading-5 text-on-surface-muted">Semua penilaian KPI yang dapat Anda lihat</p>
          </div>
          <Can permission="kpi.assess">
            <button
              type="button"
              onClick={openNewAssessmentDrawer}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Penilaian Baru</span>
            </button>
          </Can>
        </div>

        {/* Filter Bar */}
        <section aria-label="Filter penilaian" className="bg-surface border border-border rounded-xl p-4 card-shadow grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center gap-3">
          <div className="relative sm:col-span-2 lg:flex-1 lg:min-w-55">
            <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama karyawan"
              aria-label="Cari nama karyawan"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <select
            aria-label="Filter bulan"
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-auto px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="semua">Semua Bulan</option>
            {MONTH_NAMES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter tahun"
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-auto px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="semua">Semua Tahun</option>
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-auto px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="semua">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="menunggu">Menunggu</option>
            <option value="disetujui">Disetujui</option>
            <option value="ditolak">Ditolak</option>
          </select>

          <select
            aria-label="Filter area"
            value={areaFilter}
            onChange={(e) => {
              setAreaFilter(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-auto px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="semua">Semua Area</option>
            {areas.map((area) => (
              <option key={area.id} value={area.name}>
                {area.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleResetFilters}
            className="sm:col-span-2 lg:col-span-1 px-3 py-2 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle text-[14px] font-medium transition-colors whitespace-nowrap text-center lg:text-left"
          >
            Atur ulang
          </button>
        </section>

        {/* Data Table Card */}
        <section className="bg-surface border border-border rounded-xl card-shadow overflow-hidden flex flex-col">
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-border">
            {paginated.map((asmt) => {
              const emp = asmt.employee;
              if (!emp) return null;
              return (
                <div key={`mobile-${asmt.id}`} onClick={() => router.push(`/assessment/${asmt.id}`)} className="p-4 flex flex-col gap-3 hover:bg-surface-subtle transition-colors cursor-pointer">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="md" />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[14px] font-semibold text-on-surface truncate">{emp.name}</span>
                        <span className="text-[12px] text-on-surface-muted truncate">
                          {emp.positionName} • {emp.areaName}
                        </span>
                      </div>
                    </div>
                    <ScorePill score={asmt.totalScore} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-on-surface-subtle">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{asmt.periodLabel}</span>
                      <StatusBadge status={asmt.status} />
                    </div>
                    <span className="text-on-surface-muted tabular-nums">{asmt.updatedAt}</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border" onClick={(e) => e.stopPropagation()}>
                    <span className="text-[12px] text-on-surface-muted truncate">Penilai: {asmt.evaluatorName}</span>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => router.push(`/assessment/${asmt.id}`)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border bg-surface text-[12px] font-medium text-on-surface">
                        <Eye className="w-3.5 h-3.5" />
                        <span>Detail</span>
                      </button>
                      {asmt.status === "disetujui" && (
                        <button
                          type="button"
                          onClick={() => {
                            window.open(assessmentPdfUrl(asmt.id), "_blank"); // PDF dibuat server
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border bg-surface text-[12px] font-medium text-primary"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      )}
                      {asmt.status === "draft" && (
                        <Can permission="kpi.assess">
                          <button type="button" onClick={() => deleteAssessment(asmt.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-danger/30 text-[12px] font-medium text-danger">
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        </Can>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {paginated.length === 0 && (
              <div className="px-4 py-10 text-center">
                <p className="text-[14px] font-medium text-on-surface">Tidak ada penilaian yang sesuai dengan filter.</p>
                <button type="button" onClick={handleResetFilters} className="mt-2 text-[13px] font-medium text-primary hover:underline">
                  Atur ulang filter
                </button>
              </div>
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th scope="col" className="px-6 py-3 text-[12px] font-medium text-on-surface-muted">
                    Karyawan
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Area
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Periode
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Nilai
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Penilai
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Diperbarui
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginated.map((asmt) => {
                  const emp = asmt.employee;
                  if (!emp) return null;
                  return (
                    <tr key={asmt.id} onClick={() => router.push(`/assessment/${asmt.id}`)} className="hover:bg-surface-subtle transition-colors cursor-pointer">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="md" />
                          <div className="flex flex-col">
                            <span className="text-[14px] font-semibold text-on-surface">{emp.name}</span>
                            <span className="text-[12px] text-on-surface-muted">
                              {emp.positionName} • {emp.departmentName}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{emp.areaName}</td>
                      <td className="px-4 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{asmt.periodLabel}</td>
                      <td className="px-4 py-3.5">
                        <ScorePill score={asmt.totalScore} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={asmt.status} />
                      </td>
                      <td className="px-4 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{asmt.evaluatorName}</td>
                      <td className="px-4 py-3.5 text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">{asmt.updatedAt}</td>
                      <td className="px-4 py-3.5 text-right relative" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => {
                            if (openMenuId === asmt.id) {
                              setOpenMenuId(null);
                            } else {
                              setMenuAnchor(e.currentTarget);
                              setOpenMenuId(asmt.id);
                            }
                          }}
                          aria-label={`Aksi ${emp.name}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors"
                        >
                          <MoreVertical className="w-4.5 h-4.5" />
                        </button>

                        {openMenuId === asmt.id && (
                          <FloatingMenu anchor={menuAnchor} onClose={() => setOpenMenuId(null)}>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                router.push(`/assessment/${asmt.id}`);
                              }}
                              className="w-full px-3 py-2 text-[13px] text-on-surface hover:bg-surface-subtle flex items-center gap-2"
                            >
                              <Eye className="w-4 h-4 text-on-surface-muted" />
                              <span>Lihat Detail</span>
                            </button>
                            {asmt.status === "disetujui" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  window.open(assessmentPdfUrl(asmt.id), "_blank"); // PDF dibuat server
                                }}
                                className="w-full px-3 py-2 text-[13px] text-on-surface hover:bg-surface-subtle flex items-center gap-2"
                              >
                                <Download className="w-4 h-4 text-on-surface-muted" />
                                <span>Unduh PDF</span>
                              </button>
                            )}
                            {asmt.status === "draft" && (
                              <Can permission="kpi.assess">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    deleteAssessment(asmt.id);
                                  }}
                                  className="w-full px-3 py-2 text-[13px] text-danger hover:bg-danger-soft flex items-center gap-2"
                                >
                                  <Trash2 className="w-4 h-4" />
                                  <span>Hapus Draft</span>
                                </button>
                              </Can>
                            )}
                          </FloatingMenu>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {paginated.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center">
                      <p className="text-[14px] font-medium text-on-surface">Tidak ada penilaian yang sesuai dengan filter.</p>
                      <button type="button" onClick={handleResetFilters} className="mt-2 text-[13px] font-medium text-primary hover:underline">
                        Atur ulang filter
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <footer className="px-4 sm:px-6 py-3.5 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3">
              <span className="text-[12px] text-on-surface-muted tabular-nums">{filtered.length === 0 ? "0 dari 0" : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filtered.length)} dari ${filtered.length}`}</span>
              <select
                aria-label="Baris per halaman"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="px-2 py-1 rounded border border-border bg-surface text-[12px] text-on-surface focus:outline-none focus:border-primary"
              >
                <option value={10}>10 / halaman</option>
                <option value={15}>15 / halaman</option>
                <option value={25}>25 / halaman</option>
              </select>
            </div>

            <nav aria-label="Paginasi" className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
                className="inline-flex items-center justify-center w-8 h-8 rounded border border-border text-on-surface-muted hover:bg-surface-subtle disabled:opacity-40"
              >
                <ChevronLeft className="w-4.5 h-4.5" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  aria-current={pNum === safePage ? "page" : undefined}
                  className={`inline-flex items-center justify-center w-8 h-8 rounded text-[12px] font-medium tabular-nums ${pNum === safePage ? "bg-primary text-on-primary" : "border border-border text-on-surface hover:bg-surface-subtle"}`}
                >
                  {pNum}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
                className="inline-flex items-center justify-center w-8 h-8 rounded border border-border text-on-surface-muted hover:bg-surface-subtle disabled:opacity-40"
              >
                <ChevronRight className="w-4.5 h-4.5" />
              </button>
            </nav>
          </footer>
        </section>
      </main>
    </AppShell>
  );
}

function PenilaianListWithParams() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status") || "semua";
  return <PenilaianListContent key={statusParam} initialStatus={statusParam} />;
}

export default function PenilaianListPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <PenilaianListWithParams />
    </Suspense>
  );
}
