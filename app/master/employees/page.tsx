"use client";

import { Can } from "@/components/Can";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronUp, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EditEmployeeDrawer } from "@/components/EditEmployeeDrawer";
import { RightDrawer } from "@/components/RightDrawer";
import { AvatarCircle } from "@/components/StatusBadge";
import { EmploymentBadge } from "@/components/EmploymentBadge";
import { EmploymentTypeSelect } from "@/components/EmploymentTypeSelect";
import { EMPLOYMENT_TYPES } from "@/lib/employment";
import { useOrgActions, useOrgData } from "@/hooks/use-org";
import { areaHooks, companyHooks, departmentHooks, positionHooks } from "@/hooks/use-master";
import { useDebounced } from "@/hooks/use-debounced";
import { usePaginated } from "@/hooks/use-paginated";
import { mapEmployee, type ApiEmployee } from "@/lib/api/org";
import { errorMessage } from "@/lib/errors";
import { pageWindow } from "@/lib/pagination";
import { qk } from "@/lib/query-keys";
import { getTodayIsoDate } from "@/lib/kpi-calc";
import type { Employee, EmploymentType } from "@/lib/types";

const PAGE_SIZE = 15;

function NewEmployeeDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { orgNodes, companies, areas, departments } = useOrgData();
  const { createEmployeeWithPlacement } = useOrgActions();

  const activeNodes = useMemo(
    () =>
      orgNodes
        .filter((n) => n.active)
        .map((node) => {
          const company = companies.find((c) => c.id === node.companyId);
          const area = areas.find((a) => a.id === node.areaId);
          const dept = departments.find((d) => d.id === node.departmentId);
          return {
            node,
            companyName: company?.name ?? "",
            areaName: area?.name ?? "",
            deptName: dept?.name ?? "",
          };
        }),
    [orgNodes, companies, areas, departments],
  );

  const defaultNode = activeNodes.find((item) => item.node.id === "node-staf-prod") ?? activeNodes[0];

  const [name, setName] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<string>(defaultNode?.node.id ?? "");
  const [positionQuery, setPositionQuery] = useState<string>(defaultNode ? `${defaultNode.node.title} — ${defaultNode.deptName} • ${defaultNode.areaName}` : "");
  const [listOpen, setListOpen] = useState(true);
  const [startDate, setStartDate] = useState<string>(getTodayIsoDate);
  const [active, setActive] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [nik, setNik] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [employmentType, setEmploymentType] = useState<EmploymentType>("regular");

  const selectedEntry = activeNodes.find((item) => item.node.id === selectedNodeId) ?? null;

  const filteredNodes = useMemo(() => {
    const q = positionQuery.trim().toLowerCase();
    const selectedLabel = selectedEntry ? `${selectedEntry.node.title} — ${selectedEntry.deptName} • ${selectedEntry.areaName}`.toLowerCase() : "";
    if (!q || q === selectedLabel) return activeNodes;
    return activeNodes.filter(
      (item) => item.node.title.toLowerCase().includes(q) || item.deptName.toLowerCase().includes(q) || item.areaName.toLowerCase().includes(q) || item.companyName.toLowerCase().includes(q) || (item.node.label?.toLowerCase().includes(q) ?? false),
    );
  }, [activeNodes, positionQuery, selectedEntry]);

  const handleSelectNode = (entry: (typeof activeNodes)[number]) => {
    setSelectedNodeId(entry.node.id);
    setPositionQuery(`${entry.node.title} — ${entry.deptName} • ${entry.areaName}`);
    setListOpen(false);
    setErrorMsg("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createEmployeeWithPlacement({
      name,
      orgNodeId: selectedNodeId,
      startDate,
      active,
      nik,
      email,
      employmentType,
    });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Gagal menyimpan karyawan.");
      return;
    }
    onClose();
  };

  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      title="Karyawan Baru"
      description="Tambahkan karyawan dan tentukan penempatan awalnya."
      widthClass="w-[480px]"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
            Batal
          </button>
          <button
            type="submit"
            form="new-employee-form"
            disabled={!name.trim() || !selectedNodeId || saving}
            className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      <form id="new-employee-form" onSubmit={handleSubmit} className="flex flex-col gap-6">
        {errorMsg && (
          <div role="alert" className="rounded bg-danger-soft border border-danger/30 px-4 py-3 text-[12px] font-medium text-on-danger-soft">
            {errorMsg}
          </div>
        )}

        {/* Section 1: Data karyawan */}
        <section className="flex flex-col gap-3">
          <h3 className="text-[14px] font-semibold text-on-surface">Data karyawan</h3>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="emp-name" className="text-[12px] font-medium text-on-surface">
              Nama lengkap
            </label>
            <input
              id="emp-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masukkan nama lengkap karyawan"
              className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="emp-nik" className="text-[12px] font-medium text-on-surface">
                NIK
              </label>
              <input
                id="emp-nik"
                type="text"
                maxLength={50}
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="EMP-2026-007"
                className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="emp-email" className="text-[12px] font-medium text-on-surface">
                Email
              </label>
              <input
                id="emp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@perusahaan.co.id"
                className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary"
              />
            </div>
          </div>
          <EmploymentTypeSelect id="emp-type" value={employmentType} onChange={setEmploymentType} />
        </section>

        {/* Section 2: Penempatan awal */}
        <section className="flex flex-col gap-3 pt-4 border-t border-border">
          <h3 className="text-[14px] font-semibold text-on-surface">Penempatan awal</h3>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="emp-position" className="text-[12px] font-medium text-on-surface">
              Posisi pada struktur
            </label>
            <div className="relative">
              <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                id="emp-position"
                type="text"
                value={positionQuery}
                onFocus={() => setListOpen(true)}
                onClick={() => setListOpen(true)}
                onChange={(e) => {
                  setPositionQuery(e.target.value);
                  setListOpen(true);
                }}
                placeholder="Cari jabatan, departemen, atau area..."
                className="w-full pl-9 pr-9 py-2 rounded border border-primary bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none"
              />
              <button type="button" tabIndex={-1} aria-label="Toggle daftar posisi" onClick={() => setListOpen((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-on-surface">
                {listOpen ? <ChevronUp className="w-4.5 h-4.5" /> : <ChevronDown className="w-4.5 h-4.5" />}
              </button>
            </div>

            {listOpen && (
              <div role="listbox" aria-label="Pilihan posisi pada struktur" className="rounded border border-border bg-surface card-shadow divide-y divide-border max-h-56 overflow-y-auto">
                {filteredNodes.length === 0 ? (
                  <div className="px-3.5 py-2.5 text-[12px] text-on-surface-muted">Posisi tidak ditemukan.</div>
                ) : (
                  filteredNodes.map((entry) => {
                    const isSelected = entry.node.id === selectedNodeId;
                    return (
                      <button
                        key={entry.node.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectNode(entry)}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${isSelected ? "bg-primary-soft/60" : "hover:bg-surface-subtle"}`}
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="text-[14px] font-semibold text-on-surface truncate">
                            {entry.node.title}
                            {entry.node.label ? ` (${entry.node.label})` : ""}
                            {entry.node.slotNumber > 1 ? ` #${entry.node.slotNumber}` : ""}
                          </span>
                          <span className="text-[12px] text-on-surface-muted truncate">
                            {entry.deptName} • {entry.areaName} • {entry.companyName}
                          </span>
                        </div>
                        {isSelected && <Check className="w-4.5 h-4.5 text-primary shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}

            <span className="text-[12px] text-on-surface-muted">Jabatan, departemen, dan area mengikuti posisi yang dipilih.</span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="emp-start-date" className="text-[12px] font-medium text-on-surface">
              Tanggal mulai
            </label>
            <input
              id="emp-start-date"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary"
            />
          </div>
        </section>

        {/* Toggle Aktif */}
        <div className="pt-4 border-t border-border flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[14px] font-semibold text-on-surface">Aktif</span>
            <span className="text-[12px] text-on-surface-muted">Karyawan dapat dipilih pada penilaian KPI</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label="Status aktif karyawan"
            onClick={() => setActive((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 ${active ? "bg-primary" : "bg-border-strong"}`}
          >
            <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface shadow transition-transform mt-0.5 ${active ? "translate-x-5.5" : "translate-x-0.5"}`} />
          </button>
        </div>
      </form>
    </RightDrawer>
  );
}

export default function MasterKaryawanPage() {
  // daftar pendek untuk pilihan filter
  const companies = companyHooks.useList().data ?? [];
  const areas = areaHooks.useList().data ?? [];
  const departments = departmentHooks.useList().data ?? [];
  const positions = positionHooks.useList().data ?? [];
  const { updateEmployeeProfile, deleteEmployee } = useOrgActions();

  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("semua");
  const [areaFilter, setAreaFilter] = useState("semua");
  const [deptFilter, setDeptFilter] = useState("semua");
  const [positionFilter, setPositionFilter] = useState("semua");
  const [statusFilter, setStatusFilter] = useState("semua");
  const [typeFilter, setTypeFilter] = useState("semua");
  const [currentPage, setCurrentPage] = useState(1);

  const [newDrawerOpen, setNewDrawerOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  const debouncedSearch = useDebounced(search.trim());
  const pick = (value: string) => (value === "semua" ? undefined : value);

  // pencarian, filter, dan paginasi semuanya dikerjakan server
  const params = {
    page: currentPage,
    per_page: PAGE_SIZE,
    search: debouncedSearch || undefined,
    company_id: pick(companyFilter),
    branch_id: pick(areaFilter),
    department_id: pick(deptFilter),
    position_id: pick(positionFilter),
    is_active: statusFilter === "semua" ? undefined : statusFilter === "aktif" ? 1 : 0,
    employment_type: pick(typeFilter),
  };
  const employeesQ = usePaginated<ApiEmployee, Employee>(qk.master("employees-page", params), "/master/employees", params, (e) => mapEmployee(e, null));

  const paginatedRows = employeesQ.data?.rows ?? [];
  const total = employeesQ.data?.total ?? 0;
  const totalPages = employeesQ.data?.lastPage ?? 1;
  const safePage = Math.min(currentPage, totalPages);
  const loading = employeesQ.isPending;
  const error = employeesQ.error ? errorMessage(employeesQ.error) : null;

  // mis. baris terakhir di halaman terakhir dihapus: mundur ke halaman yang masih ada
  if (employeesQ.data && !employeesQ.isPlaceholderData && currentPage > totalPages) setCurrentPage(totalPages);

  const rangeStart = total === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, total);

  return (
    <AppShell breadcrumbs={[{ label: "Master Data" }, { label: "Karyawan" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {loading && (
          <p role="status" className="text-[13px] text-on-surface-muted">
            Memuat data karyawan...
          </p>
        )}
        {error && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {error}
          </div>
        )}

        {/* Page Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">Karyawan</h1>
            <p className="text-[14px] text-on-surface-muted">Data karyawan dan penempatannya</p>
          </div>
          <Can permission="master.manage">
            <button
              type="button"
              onClick={() => setNewDrawerOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors"
            >
              <Plus className="w-4.5 h-4.5" aria-hidden="true" />
              <span>Karyawan Baru</span>
            </button>
          </Can>
        </header>

        {/* Filter Bar */}
        <section className="bg-surface border border-border rounded-md p-3.5 sm:p-4 card-shadow grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative">
            <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nama, NIK, jabatan, departemen"
              aria-label="Cari nama karyawan"
              className="w-full pl-9 pr-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary"
            />
          </div>

          <select
            aria-label="Filter Perusahaan"
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Perusahaan</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Area"
            value={areaFilter}
            onChange={(e) => {
              setAreaFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Area</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Departemen"
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Departemen</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Jabatan"
            value={positionFilter}
            onChange={(e) => {
              setPositionFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Jabatan</option>
            {positions.map((pos) => (
              <option key={pos.id} value={pos.id}>
                {pos.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>

          <select
            aria-label="Filter Jenis Karyawan"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="semua">Semua Jenis</option>
            {EMPLOYMENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </section>

        {/* Table Card */}
        <section className="bg-surface border border-border rounded-md card-shadow overflow-hidden">
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-border">
            {paginatedRows.length === 0 ? (
              <div className="px-4 py-10 text-center text-[14px] text-on-surface-muted">Tidak ada karyawan yang sesuai dengan filter.</div>
            ) : (
              paginatedRows.map((emp) => {
                const companyName = companies.find((c) => c.id === emp.companyId)?.name ?? "—";
                const isEditing = editingEmployee?.id === emp.id;

                return (
                  <article key={emp.id} className={`p-4 flex flex-col gap-3 ${isEditing ? "bg-primary-soft/20" : ""}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="md" />
                        <div className="min-w-0">
                          <Link href={`/master/employees/${emp.id}`} className="block text-[14px] font-semibold text-on-surface hover:text-primary truncate transition-colors">
                            {emp.name}
                          </Link>
                          <p className="text-[12px] text-on-surface-muted truncate">
                            {emp.positionName} • {emp.departmentName}
                          </p>
                          <EmploymentBadge type={emp.employmentType} size="sm" className="mt-1" />
                        </div>
                      </div>
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${emp.active ? "bg-success-soft text-on-success-soft" : "bg-surface-muted text-on-surface-subtle"}`}>
                        {emp.active ? "Aktif" : "Nonaktif"}
                      </span>
                    </div>

                    <div className="text-[12px] text-on-surface-subtle flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{emp.areaName}</span>
                      <span className="text-border">•</span>
                      <span>{companyName}</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
                      <Link href={`/master/employees/${emp.id}`} className="flex-1 text-center px-3 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle text-primary text-[12px] font-medium">
                        Lihat penempatan
                      </Link>
                      <Can permission="master.manage">
                        <button type="button" onClick={() => setEditingEmployee(emp)} className="px-3 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle text-on-surface text-[12px] font-medium">
                          Ubah
                        </button>
                      </Can>
                      <Can permission="master.manage">
                        <button type="button" onClick={() => deleteEmployee(emp.id)} className="px-3 py-1.5 rounded border border-border bg-surface hover:bg-danger-soft text-danger text-[12px] font-medium">
                          Hapus
                        </button>
                      </Can>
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
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Nama
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Jabatan
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Departemen
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Area
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Perusahaan
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-[14px] text-on-surface-muted">
                      Tidak ada karyawan yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((emp) => {
                    const companyName = companies.find((c) => c.id === emp.companyId)?.name ?? "—";
                    const isEditing = editingEmployee?.id === emp.id;

                    return (
                      <tr key={emp.id} className={`transition-colors ${isEditing ? "bg-primary-soft/20" : "hover:bg-surface-subtle"}`}>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="md" />
                            <Link href={`/master/employees/${emp.id}`} className="text-[14px] font-semibold text-on-surface hover:text-primary transition-colors">
                              {emp.name} - {emp.employmentType}
                            </Link>
                            <EmploymentBadge type={emp.employmentType} size="sm" />
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-[14px] text-on-surface whitespace-nowrap">{emp.positionName}</td>
                        <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{emp.departmentName}</td>
                        <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{emp.areaName}</td>
                        <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{companyName}</td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-medium ${emp.active ? "bg-success-soft text-on-success-soft" : "bg-surface-muted text-on-surface-subtle"}`}>
                            {emp.active ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <Link href={`/master/employees/${emp.id}`} className="text-primary hover:text-primary-hover text-[12px] font-medium mr-3">
                            Lihat penempatan
                          </Link>
                          <Can permission="master.manage">
                            <button type="button" onClick={() => setEditingEmployee(emp)} className="text-on-surface-subtle hover:text-on-surface text-[12px] font-medium mr-3">
                              Ubah
                            </button>
                          </Can>
                          <Can permission="master.manage">
                            <button type="button" onClick={() => deleteEmployee(emp.id)} className="text-danger hover:underline text-[12px] font-medium">
                              Hapus
                            </button>
                          </Can>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <footer className="px-4 sm:px-5 py-3.5 border-t border-border bg-surface-subtle flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
            <span className="text-[12px] text-on-surface-muted tabular-nums">{total === 0 ? "Menampilkan 0 karyawan" : `Menampilkan ${rangeStart}–${rangeEnd} dari ${total} karyawan`}</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(safePage - 1)}
                aria-label="Halaman sebelumnya"
                className="px-2.5 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle text-on-surface text-[12px] font-medium disabled:bg-surface-muted disabled:text-on-surface-muted disabled:cursor-not-allowed"
              >
                Sebelumnya
              </button>
              {pageWindow(safePage, totalPages).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  aria-current={pageNum === safePage ? "page" : undefined}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`px-3 py-1.5 rounded text-[12px] font-medium tabular-nums ${pageNum === safePage ? "bg-primary text-on-primary" : "border border-border bg-surface hover:bg-surface-subtle text-on-surface"}`}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(safePage + 1)}
                aria-label="Halaman berikutnya"
                className="px-2.5 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle text-on-surface text-[12px] font-medium disabled:bg-surface-muted disabled:text-on-surface-muted disabled:cursor-not-allowed"
              >
                Berikutnya
              </button>
            </div>
          </footer>
        </section>
      </main>

      {newDrawerOpen && <NewEmployeeDrawer open={newDrawerOpen} onClose={() => setNewDrawerOpen(false)} />}

      <EditEmployeeDrawer employee={editingEmployee} onClose={() => setEditingEmployee(null)} onSave={updateEmployeeProfile} />
    </AppShell>
  );
}
