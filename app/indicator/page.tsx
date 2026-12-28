"use client";

import { Can } from "@/components/Can";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CopyPlus, Eye, Info, Lock, MoreVertical, Plus, Power, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RightDrawer } from "@/components/RightDrawer";
import { FloatingMenu } from "@/components/FloatingMenu";
import { NO_TEMPLATES, useIndicatorActions, useIndicatorLookups } from "@/hooks/use-indicators";
import type { KpiTemplate } from "@/lib/types";
import { useDebounced } from "@/hooks/use-debounced";
import { usePaginated } from "@/hooks/use-paginated";
import { buildTemplates, type ApiIndicator } from "@/lib/api/indicators";
import { pageWindow } from "@/lib/pagination";
import { qk } from "@/lib/query-keys";

const PAGE_SIZE = 10;
const PAGE_BUTTON = "px-2.5 py-1.5 rounded-lg border border-border bg-surface text-[12px] font-medium text-on-surface hover:bg-surface-muted disabled:bg-surface-muted disabled:text-on-surface-muted disabled:cursor-not-allowed";
const toRow = (i: ApiIndicator): KpiTemplate => ({ ...buildTemplates([i])[0], version: i.version ?? 1 });

export default function IndikatorPage() {
  const router = useRouter();
  const { companies, areas, departments, positions } = useIndicatorLookups();
  const { createIndicator, createNewVersion, activateIndicator, deactivateIndicator, deleteIndicator } = useIndicatorActions();

  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("semua");
  const [areaFilter, setAreaFilter] = useState("semua");
  const [deptFilter, setDeptFilter] = useState("semua");
  const [positionFilter, setPositionFilter] = useState("semua");
  const [statusFilter, setStatusFilter] = useState("semua");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search.trim());
  const pick = (value: string) => (value === "semua" ? undefined : value);

  // pencarian, filter, dan paginasi dikerjakan server; hanya versi terbaru yang ditampilkan
  const params = {
    latest: 1,
    page,
    per_page: PAGE_SIZE,
    search: debouncedSearch || undefined,
    company_id: pick(companyFilter),
    branch_id: pick(areaFilter),
    department_id: pick(deptFilter),
    position_id: pick(positionFilter),
    is_active: statusFilter === "semua" ? undefined : statusFilter === "aktif" ? 1 : 0,
  };
  const templatesQ = usePaginated<ApiIndicator, KpiTemplate>(qk.kpi("indicators-page", params), "/kpi/indicators", params, toRow);
  const filtered = templatesQ.data?.rows ?? NO_TEMPLATES;
  const total = templatesQ.data?.total ?? 0;
  const totalPages = templatesQ.data?.lastPage ?? 1;
  const safePage = Math.min(page, totalPages);
  if (templatesQ.data && !templatesQ.isPlaceholderData && page > totalPages) setPage(totalPages);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  // New Indicator Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formCompanyId, setFormCompanyId] = useState(companies[0]?.id || "");
  const [formAreaId, setFormAreaId] = useState("");
  const [formDeptId, setFormDeptId] = useState("");
  const [formPositionId, setFormPositionId] = useState("");
  const [formError, setFormError] = useState("");
  const [creating, setCreating] = useState(false);

  const handleOpenCreate = () => {
    setFormName("");
    setFormCompanyId(companies[0]?.id || "");
    setFormAreaId(areas.find((a) => a.name === "Kantor Pusat")?.id || areas[0]?.id || "");
    setFormDeptId("");
    setFormPositionId("");
    setFormError("");
    setDrawerOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCompanyId || !formAreaId || !formDeptId || !formPositionId) {
      setFormError("Lengkapi seluruh bidang yang bertanda wajib (*).");
      return;
    }
    setCreating(true);
    const res = await createIndicator({
      name: formName,
      companyId: formCompanyId,
      areaId: formAreaId,
      departmentId: formDeptId,
      positionId: formPositionId,
    });
    setCreating(false);
    if (!res.ok) {
      setFormError(res.error); // mis. 422 dari backend; drawer tetap terbuka
      return;
    }
    setDrawerOpen(false);
    router.push(`/indicator/${res.id}`);
  };

  return (
    <AppShell breadcrumbs={[{ label: "Performa", href: "/" }, { label: "Indikator KPI" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {templatesQ.isPending && (
          <p role="status" className="text-[13px] text-on-surface-muted">
            Memuat indikator KPI...
          </p>
        )}
        {templatesQ.isError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat indikator: {templatesQ.error.message}
          </div>
        )}

        {/* Page Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">Indikator KPI</h1>
            <p className="text-[14px] text-on-surface-muted">Kumpulan butir penilaian per jabatan</p>
          </div>
          <Can permission="kpi.manage">
            <button
              type="button"
              onClick={handleOpenCreate}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Indikator Baru</span>
            </button>
          </Can>
        </header>

        {/* Filter Bar */}
        <section aria-label="Filter indikator KPI" className="bg-surface border border-border rounded-xl p-3.5 sm:p-4 card-shadow grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center gap-3">
          <div className="relative sm:col-span-2 lg:flex-1 lg:min-w-50">
            <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama indikator..."
              aria-label="Cari nama indikator"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <select
            aria-label="Perusahaan"
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-auto rounded-lg border border-border bg-surface text-[14px] text-on-surface py-2 pl-3 pr-8 focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Perusahaan</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Area"
            value={areaFilter}
            onChange={(e) => {
              setAreaFilter(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-auto rounded-lg border border-border bg-surface text-[14px] text-on-surface py-2 pl-3 pr-8 focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Area</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Departemen"
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-auto rounded-lg border border-border bg-surface text-[14px] text-on-surface py-2 pl-3 pr-8 focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Departemen</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Jabatan"
            value={positionFilter}
            onChange={(e) => {
              setPositionFilter(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-auto rounded-lg border border-border bg-surface text-[14px] text-on-surface py-2 pl-3 pr-8 focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Jabatan</option>
            {positions.map((pos) => (
              <option key={pos.id} value={pos.id}>
                {pos.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-auto sm:col-span-2 lg:col-span-1 rounded-lg border border-border bg-surface text-[14px] text-on-surface py-2 pl-3 pr-8 focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </section>

        {/* Data Table Card */}
        <section className="bg-surface border border-border rounded-xl card-shadow overflow-hidden flex flex-col">
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-border">
            {filtered.length === 0 ? (
              <div className="px-4 py-10 text-center text-[14px] text-on-surface-muted">Tidak ada indikator KPI yang sesuai dengan filter.</div>
            ) : (
              filtered.map((tpl) => {
                const totalWeight = tpl.totalWeight ?? tpl.items.reduce((acc, i) => acc + i.weight, 0);
                const isActive = (tpl.status || "aktif") === "aktif";
                const isLocked = Boolean(tpl.locked);
                const pctWidth = Math.min(100, Math.max(0, totalWeight));

                return (
                  <article key={tpl.id} className="p-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/indicator/${tpl.id}`} className="text-[15px] font-semibold text-on-surface hover:text-primary transition-colors min-w-0">
                        {tpl.name}
                      </Link>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[12px] font-semibold text-on-surface-subtle tabular-nums">v{tpl.version || 1}</span>
                        {isLocked && <Lock className="w-3.5 h-3.5 text-on-surface-muted" aria-label="Terkunci" />}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-medium">{tpl.companyName || "PT Maju Bersama"}</span>
                      <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-medium">{tpl.areaName || "Kantor Pusat"}</span>
                      <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-medium">{tpl.departmentName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[11px] font-medium">{tpl.positionName}</span>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[12px] text-on-surface-subtle tabular-nums">{tpl.itemCount ?? tpl.items.length} butir</span>
                        <span className="text-border">•</span>
                        <div className="flex items-center gap-2">
                          <div className="w-14 h-1.5 rounded-full bg-surface-muted overflow-hidden">
                            <div style={{ width: `${pctWidth}%` }} className={`h-full rounded-full ${totalWeight === 100 ? "bg-success" : totalWeight > 100 ? "bg-danger" : "bg-warning"}`} />
                          </div>
                          <span className={`text-[12px] font-medium tabular-nums ${totalWeight === 100 ? "text-on-success-soft" : totalWeight > 100 ? "text-on-danger-soft" : "text-on-warning-soft"}`}>{totalWeight}%</span>
                        </div>
                      </div>

                      {isActive ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[12px] font-medium shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                          <span>Aktif</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-on-surface-muted" aria-hidden="true" />
                          <span>Nonaktif</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
                      <Link
                        href={`/indicator/${tpl.id}`}
                        className="flex-1 min-w-22.5 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-[12px] font-medium text-on-surface"
                      >
                        <Eye className="w-3.5 h-3.5 text-on-surface-muted" />
                        <span>Detail</span>
                      </Link>
                      <Can permission="kpi.manage">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await createNewVersion(tpl.id);
                            if (res.ok) router.push(`/indicator/${res.id}`);
                          }}
                          className="flex-1 min-w-25 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-[12px] font-medium text-on-surface"
                        >
                          <CopyPlus className="w-3.5 h-3.5 text-on-surface-muted" />
                          <span>Versi Baru</span>
                        </button>
                      </Can>
                      {!isLocked && (
                        <Can permission="kpi.manage">
                          <button
                            type="button"
                            onClick={async () => {
                              if (isActive) {
                                await deactivateIndicator(tpl.id);
                                return;
                              }
                              const res = await activateIndicator(tpl.id);
                              if (!res.ok) router.push(`/indicator/${tpl.id}`); // alasan sudah tampil di toast
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-[12px] font-medium text-on-surface"
                          >
                            <Power className="w-3.5 h-3.5 text-on-surface-muted" />
                            <span>{isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                          </button>
                        </Can>
                      )}
                      {!isLocked && (
                        <Can permission="kpi.manage">
                          <button
                            type="button"
                            onClick={() => deleteIndicator(tpl.id)}
                            aria-label={`Hapus ${tpl.name}`}
                            className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg bg-surface border border-border hover:bg-danger-soft text-[12px] font-medium text-danger"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </Can>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <div className="hidden md:block w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th scope="col" className="px-6 py-3 text-[12px] font-medium text-on-surface-muted">
                    Nama indikator
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Cakupan
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Butir
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Total bobot
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                    Versi
                  </th>
                  <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-[14px] text-on-surface-muted">
                      Tidak ada indikator KPI yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((tpl) => {
                    const totalWeight = tpl.totalWeight ?? tpl.items.reduce((acc, i) => acc + i.weight, 0);
                    const isActive = (tpl.status || "aktif") === "aktif";
                    const isLocked = Boolean(tpl.locked);
                    const pctWidth = Math.min(100, Math.max(0, totalWeight));

                    return (
                      <tr key={tpl.id} className="hover:bg-surface-subtle transition-colors group">
                        <td className="px-6 py-4">
                          <Link href={`/indicator/${tpl.id}`} className="text-[14px] font-semibold text-on-surface group-hover:text-primary transition-colors">
                            {tpl.name}
                          </Link>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">{tpl.companyName || "PT Maju Bersama"}</span>
                            <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">{tpl.areaName || "Kantor Pusat"}</span>
                            <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">{tpl.departmentName}</span>
                            <span className="px-2 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[12px] font-medium">{tpl.positionName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[14px] text-on-surface tabular-nums whitespace-nowrap">{tpl.itemCount ?? tpl.items.length} butir</td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2.5 min-w-30">
                            <div className="w-16 h-1.5 rounded-full bg-surface-muted overflow-hidden">
                              <div style={{ width: `${pctWidth}%` }} className={`h-full rounded-full ${totalWeight === 100 ? "bg-success" : totalWeight > 100 ? "bg-danger" : "bg-warning"}`} />
                            </div>
                            <span className={`text-[12px] font-medium tabular-nums ${totalWeight === 100 ? "text-on-success-soft" : totalWeight > 100 ? "text-on-danger-soft" : "text-on-warning-soft"}`}>{totalWeight}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            {isActive ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[12px] font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-on-surface-muted" aria-hidden="true" />
                                <span>Nonaktif</span>
                              </span>
                            )}
                            {isLocked && (
                              <span title="Terkunci karena sudah dipakai penilaian" aria-label="Terkunci karena sudah dipakai penilaian" className="inline-flex items-center text-on-surface-muted cursor-help">
                                <Lock className="w-4 h-4" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col">
                            <span className="text-[14px] font-semibold text-on-surface tabular-nums">v{tpl.version || 1}</span>
                            {tpl.replacesVersion && <span className="text-[12px] text-on-surface-muted">menggantikan v{tpl.replacesVersion}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              if (openMenuId === tpl.id) {
                                setOpenMenuId(null);
                              } else {
                                setMenuAnchor(e.currentTarget);
                                setOpenMenuId(tpl.id);
                              }
                            }}
                            aria-label={`Aksi ${tpl.name}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors"
                          >
                            <MoreVertical className="w-4.5 h-4.5" />
                          </button>

                          {openMenuId === tpl.id && (
                            <FloatingMenu anchor={menuAnchor} onClose={() => setOpenMenuId(null)}>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  router.push(`/indicator/${tpl.id}`);
                                }}
                                className="w-full px-3.5 py-2 text-[13px] text-on-surface hover:bg-surface-subtle flex items-center gap-2"
                              >
                                <Eye className="w-4 h-4 text-on-surface-muted" />
                                <span>Lihat Detail</span>
                              </button>
                              <Can permission="kpi.manage">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setOpenMenuId(null);
                                    const res = await createNewVersion(tpl.id);
                                    if (res.ok) router.push(`/indicator/${res.id}`);
                                  }}
                                  className="w-full px-3.5 py-2 text-[13px] text-on-surface hover:bg-surface-subtle flex items-center gap-2"
                                >
                                  <CopyPlus className="w-4 h-4 text-on-surface-muted" />
                                  <span>Buat Versi Baru</span>
                                </button>
                              </Can>
                              {!isLocked && (
                                <Can permission="kpi.manage">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setOpenMenuId(null);
                                      if (isActive) {
                                        await deactivateIndicator(tpl.id);
                                        return;
                                      }
                                      const res = await activateIndicator(tpl.id);
                                      if (!res.ok) router.push(`/indicator/${tpl.id}`); // alasan sudah tampil di toast
                                    }}
                                    className="w-full px-3.5 py-2 text-[13px] text-on-surface hover:bg-surface-subtle flex items-center gap-2"
                                  >
                                    <Power className="w-4 h-4 text-on-surface-muted" />
                                    <span>{isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                                  </button>
                                </Can>
                              )}
                              {!isLocked && (
                                <Can permission="kpi.manage">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      deleteIndicator(tpl.id);
                                    }}
                                    className="w-full px-3.5 py-2 text-[13px] text-danger hover:bg-danger-soft flex items-center gap-2"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    <span>Hapus</span>
                                  </button>
                                </Can>
                              )}
                            </FloatingMenu>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <footer className="px-4 sm:px-5 py-3.5 border-t border-border bg-surface-subtle flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-on-surface-muted tabular-nums">
              {total === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}-{Math.min(safePage * PAGE_SIZE, total)} dari {total}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} className={PAGE_BUTTON}>
                Sebelumnya
              </button>
              {pageWindow(safePage, totalPages).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-current={n === safePage ? "page" : undefined}
                  onClick={() => setPage(n)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-medium tabular-nums ${n === safePage ? "bg-primary text-on-primary" : "border border-border bg-surface text-on-surface hover:bg-surface-muted"}`}
                >
                  {n}
                </button>
              ))}
              <button type="button" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)} className={PAGE_BUTTON}>
                Berikutnya
              </button>
            </div>
          </footer>
        </section>
      </main>

      {/* Right-Side Sheet (480px): Indikator Baru */}
      <RightDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Indikator Baru"
        description="Tentukan nama dan cakupan jabatan untuk kumpulan KPI baru."
        footer={
          <>
            <button type="button" onClick={() => setDrawerOpen(false)} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
              Batal
            </button>
            <button
              type="submit"
              form="new-indicator-form"
              disabled={creating}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {creating ? "Menyimpan..." : "Simpan"}
            </button>
          </>
        }
      >
        <form id="new-indicator-form" onSubmit={handleCreateSubmit} className="flex flex-col gap-4">
          {formError && (
            <div role="alert" className="rounded-lg bg-danger-soft border border-danger/30 px-3.5 py-2.5 text-[13px] text-on-danger-soft">
              {formError}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-nama" className="text-[12px] font-medium text-on-surface">
              Nama indikator <span className="text-danger">*</span>
            </label>
            <input
              id="field-nama"
              type="text"
              required
              value={formName}
              onChange={(e) => {
                setFormName(e.target.value);
                setFormError("");
              }}
              placeholder="Contoh: KPI Staf HRD"
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-perusahaan" className="text-[12px] font-medium text-on-surface">
              Perusahaan <span className="text-danger">*</span>
            </label>
            <select
              id="field-perusahaan"
              value={formCompanyId}
              onChange={(e) => setFormCompanyId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-area" className="text-[12px] font-medium text-on-surface">
              Area <span className="text-danger">*</span>
            </label>
            <select
              id="field-area"
              value={formAreaId}
              onChange={(e) => setFormAreaId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-departemen" className="text-[12px] font-medium text-on-surface">
              Departemen <span className="text-danger">*</span>
            </label>
            <select
              id="field-departemen"
              required
              value={formDeptId}
              onChange={(e) => {
                setFormDeptId(e.target.value);
                setFormError("");
              }}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="">Cari atau pilih departemen...</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-jabatan" className="text-[12px] font-medium text-on-surface">
              Jabatan <span className="text-danger">*</span>
            </label>
            <select
              id="field-jabatan"
              required
              value={formPositionId}
              onChange={(e) => {
                setFormPositionId(e.target.value);
                setFormError("");
              }}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="">Cari atau pilih jabatan...</option>
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.level})
                </option>
              ))}
            </select>
          </div>

          {/* Info Callout */}
          <div className="rounded-lg bg-info-soft border border-info/30 p-3.5 flex items-start gap-2.5 text-on-info-soft mt-1">
            <Info className="w-4.5 h-4.5 text-info shrink-0 mt-0.5" />
            <p className="text-[12px] leading-4 font-medium">Indikator baru berstatus nonaktif sampai butir dan aturan skornya lengkap, lalu diaktifkan.</p>
          </div>
        </form>
      </RightDrawer>
    </AppShell>
  );
}
