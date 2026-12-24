"use client";

import { Can } from "@/components/Can";
import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Check, ChevronDown, Info, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EditEmployeeDrawer } from "@/components/EditEmployeeDrawer";
import { RightDrawer } from "@/components/RightDrawer";
import { AvatarCircle, ScorePill, StatusBadge } from "@/components/StatusBadge";
import { NO_ASSESSMENTS, useAssessments } from "@/hooks/use-assessments";
import { useEmployeePlacements, useOrgActions, useOrgData, type ActionResult } from "@/hooks/use-org";
import { formatIsoDateToIndonesian, getTodayIsoDate } from "@/lib/kpi-calc";
import type { EmployeePlacement, PlacementType } from "@/lib/types";

function NewPlacementDrawer({ employeeId, employeeName, activeNodeIds, onClose }: { employeeId: string; employeeName: string; activeNodeIds: Set<string>; onClose: () => void }) {
  const { orgNodes, companies, areas, departments } = useOrgData();
  const { addEmployeePlacement } = useOrgActions();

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
            displayText: `${node.title} — ${area?.name ?? ""}`,
          };
        }),
    [orgNodes, companies, areas, departments],
  );

  // Pick a node not yet occupied if possible, else first node
  const initialEntry = activeNodes.find((item) => !activeNodeIds.has(item.node.id)) ?? activeNodes[0];

  const [selectedNodeId, setSelectedNodeId] = useState<string>(initialEntry?.node.id ?? "");
  const [query, setQuery] = useState<string>(initialEntry?.displayText ?? "");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [placementType, setPlacementType] = useState<PlacementType>("utama");
  const [startDate, setStartDate] = useState<string>(getTodayIsoDate);
  const [endDate, setEndDate] = useState<string>("");
  const [submitError, setSubmitError] = useState<string>("");

  const selectedEntry = activeNodes.find((item) => item.node.id === selectedNodeId) ?? null;
  const isDuplicateNode = Boolean(selectedNodeId && activeNodeIds.has(selectedNodeId));

  const filteredNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selectedEntry && q === selectedEntry.displayText.toLowerCase())) {
      return activeNodes;
    }
    return activeNodes.filter((item) => item.node.title.toLowerCase().includes(q) || item.deptName.toLowerCase().includes(q) || item.areaName.toLowerCase().includes(q) || item.companyName.toLowerCase().includes(q));
  }, [activeNodes, query, selectedEntry]);

  const handleSelectNode = (entry: (typeof activeNodes)[number]) => {
    setSelectedNodeId(entry.node.id);
    setQuery(entry.displayText);
    setDropdownOpen(false);
    setSubmitError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNodeId || isDuplicateNode || !startDate) return;
    const res = await addEmployeePlacement({
      employeeId,
      orgNodeId: selectedNodeId,
      type: placementType,
      startDate,
      endDate: endDate.trim() || null,
    });
    if (!res.ok) {
      setSubmitError(res.error || "Gagal menyimpan penempatan.");
      return;
    }
    onClose();
  };

  return (
    <RightDrawer
      open={true}
      onClose={onClose}
      title="Penempatan Baru"
      description={employeeName}
      widthClass="w-[480px]"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
            Batal
          </button>
          <button
            type="submit"
            form="new-placement-form"
            disabled={!selectedNodeId || isDuplicateNode || !startDate}
            className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Simpan
          </button>
        </>
      }
    >
      <form id="new-placement-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        {(isDuplicateNode || submitError) && (
          <div role="alert" className="rounded bg-danger-soft border border-danger/30 px-4 py-3 flex items-start gap-2.5 text-on-danger-soft">
            <AlertCircle className="w-4.5 h-4.5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            <span className="text-[12px] font-medium leading-4">{submitError || "Karyawan sudah ditempatkan pada node ini."}</span>
          </div>
        )}

        {/* Posisi tujuan (searchable select) */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="posisi-tujuan" className="text-[12px] font-medium text-on-surface">
            Posisi tujuan
          </label>
          <div className="relative">
            <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              id="posisi-tujuan"
              type="text"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onClick={() => setDropdownOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Cari jabatan, departemen, atau area..."
              className={`w-full pl-9 pr-9 py-2 rounded border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none ${
                isDuplicateNode ? "border-danger focus:border-danger" : "border-border focus:border-primary"
              }`}
            />
            <button type="button" tabIndex={-1} aria-label="Toggle pilihan posisi tujuan" onClick={() => setDropdownOpen((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-on-surface">
              <ChevronDown className={`w-4.5 h-4.5 transition-transform ${dropdownOpen ? "rotate-180" : ""}`} />
            </button>

            {dropdownOpen && (
              <div role="listbox" aria-label="Daftar posisi tujuan" className="absolute left-0 right-0 top-full mt-1 z-30 max-h-56 overflow-y-auto rounded border border-border bg-surface shadow-lg divide-y divide-border">
                {filteredNodes.length === 0 ? (
                  <div className="px-3.5 py-2.5 text-[12px] text-on-surface-muted">Posisi tidak ditemukan.</div>
                ) : (
                  filteredNodes.map((entry) => {
                    const selected = entry.node.id === selectedNodeId;
                    const alreadyOccupied = activeNodeIds.has(entry.node.id);
                    return (
                      <button
                        key={entry.node.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => handleSelectNode(entry)}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${selected ? "bg-primary-soft/60" : "hover:bg-surface-subtle"}`}
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="text-[13px] font-semibold text-on-surface truncate">
                            {entry.node.title}
                            {entry.node.label ? ` (${entry.node.label})` : ""}
                            {alreadyOccupied ? " • Sudah ditempati" : ""}
                          </span>
                          <span className="text-[11px] text-on-surface-muted truncate">
                            {entry.deptName} • {entry.areaName} • {entry.companyName}
                          </span>
                        </div>
                        {selected && <Check className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Jenis penempatan */}
        <fieldset className="flex flex-col gap-2">
          <legend className="text-[12px] font-medium text-on-surface mb-1">Jenis penempatan</legend>
          <div className="grid grid-cols-1 gap-2.5">
            <label className={`relative flex items-start gap-3 p-3.5 rounded border cursor-pointer transition-colors ${placementType === "utama" ? "border-primary bg-primary-soft/50" : "border-border bg-surface hover:bg-surface-subtle"}`}>
              <input type="radio" name="jenis-penempatan" value="utama" checked={placementType === "utama"} onChange={() => setPlacementType("utama")} className="mt-0.5 text-primary border-border-strong focus:ring-primary" />
              <span className="flex flex-col gap-0.5">
                <span className="text-[14px] font-semibold text-on-surface">Penempatan utama (mutasi/promosi)</span>
                <span className="text-[12px] text-on-surface-muted">Menjadi posisi utama karyawan pada struktur organisasi.</span>
              </span>
            </label>

            <label className={`relative flex items-start gap-3 p-3.5 rounded border cursor-pointer transition-colors ${placementType === "rangkap" ? "border-primary bg-primary-soft/50" : "border-border bg-surface hover:bg-surface-subtle"}`}>
              <input type="radio" name="jenis-penempatan" value="rangkap" checked={placementType === "rangkap"} onChange={() => setPlacementType("rangkap")} className="mt-0.5 text-primary border-border-strong focus:ring-primary" />
              <span className="flex flex-col gap-0.5">
                <span className="text-[14px] font-semibold text-on-surface">Rangkap jabatan</span>
                <span className="text-[12px] text-on-surface-muted">Penugasan tambahan tanpa menutup penempatan utama saat ini.</span>
              </span>
            </label>
          </div>
        </fieldset>

        {/* Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tgl-mulai" className="text-[12px] font-medium text-on-surface">
              Tanggal mulai
            </label>
            <input
              id="tgl-mulai"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tgl-selesai" className="text-[12px] font-medium text-on-surface">
              Tanggal selesai (opsional)
            </label>
            <input
              id="tgl-selesai"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Info Callout */}
        <div className="rounded bg-info-soft border border-info/20 px-4 py-3 flex items-start gap-2.5 text-on-info-soft">
          <Info className="w-4.5 h-4.5 text-info shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[12px] leading-4">Penempatan utama baru otomatis menutup penempatan utama sebelumnya satu hari sebelum tanggal mulai.</p>
        </div>
      </form>
    </RightDrawer>
  );
}

function EditPlacementDatesDrawer({ placement, onClose, onSave }: { placement: EmployeePlacement; onClose: () => void; onSave: (placementId: string, startDate: string, endDate: string | null) => Promise<ActionResult> }) {
  const [startDate, setStartDate] = useState(placement.startDate);
  const [endDate, setEndDate] = useState(placement.endDate ?? "");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate) return;
    const res = await onSave(placement.id, startDate, endDate.trim() || null);
    if (!res.ok) {
      setErrorMsg(res.error || "Gagal memperbarui tanggal.");
      return;
    }
    onClose();
  };

  return (
    <RightDrawer
      open={true}
      onClose={onClose}
      title="Ubah Tanggal Penempatan"
      description={`${placement.positionTitle} • ${placement.departmentName} • ${placement.areaName}`}
      widthClass="w-[480px]"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium">
            Batal
          </button>
          <button type="submit" form="edit-placement-dates-form" className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium">
            Simpan
          </button>
        </>
      }
    >
      <form id="edit-placement-dates-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        {errorMsg && (
          <div role="alert" className="rounded bg-danger-soft border border-danger/30 px-4 py-3 text-[12px] font-medium text-on-danger-soft">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-start-date" className="text-[12px] font-medium text-on-surface">
            Tanggal mulai
          </label>
          <input
            id="edit-start-date"
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-end-date" className="text-[12px] font-medium text-on-surface">
            Tanggal selesai (kosongkan jika masih aktif)
          </label>
          <input
            id="edit-end-date"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary"
          />
        </div>
      </form>
    </RightDrawer>
  );
}

const NO_PLACEMENTS: EmployeePlacement[] = [];

function DetailKaryawanInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "ringkasan" ? "ringkasan" : "riwayat";

  // riwayat penilaian karyawan ini (server membatasi sesuai hak akses Anda)
  const { data: assessments = NO_ASSESSMENTS } = useAssessments({ employeeId: params.id });
  const { employees, companies, loading, error: orgError } = useOrgData();
  const { updateEmployeeProfile, updatePlacementDates, deletePlacement } = useOrgActions();
  const placementsQ = useEmployeePlacements(params.id);
  const placements = placementsQ.data ?? NO_PLACEMENTS;

  const [activeTab, setActiveTab] = useState<"ringkasan" | "riwayat">(initialTab);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [newPlacementOpen, setNewPlacementOpen] = useState(false);
  const [editingDatesPlacement, setEditingDatesPlacement] = useState<EmployeePlacement | null>(null);

  const employee = useMemo(() => employees.find((e) => e.id === params.id) ?? null, [employees, params.id]);

  const employeePlacements = useMemo(() => {
    if (!employee) return [];
    return placements
      .filter((p) => p.employeeId === employee.id)
      .sort((a, b) => {
        const aActive = !a.endDate;
        const bActive = !b.endDate;
        if (aActive !== bActive) return aActive ? -1 : 1;
        if (a.type !== b.type) return a.type === "utama" ? -1 : 1;
        return b.startDate.localeCompare(a.startDate);
      });
  }, [employee, placements]);

  const activePlacementNodeIds = useMemo(() => new Set(employeePlacements.filter((p) => !p.endDate).map((p) => p.orgNodeId)), [employeePlacements]);

  const employeeAssessments = useMemo(() => {
    if (!employee) return [];
    return assessments.filter((a) => a.employeeId === employee.id);
  }, [employee, assessments]);

  if (loading) {
    return (
      <AppShell breadcrumbs={[{ label: "Karyawan", href: "/master/employees" }, { label: "Memuat..." }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div role="status" className="h-32 rounded-md bg-surface border border-border animate-pulse" />
        </main>
      </AppShell>
    );
  }

  if (orgError) {
    return (
      <AppShell breadcrumbs={[{ label: "Karyawan", href: "/master/employees" }, { label: "Gagal memuat" }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {orgError}
          </div>
        </main>
      </AppShell>
    );
  }

  if (!employee) {
    return (
      <AppShell breadcrumbs={[{ label: "Karyawan", href: "/master/employees" }, { label: "Tidak ditemukan" }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-4 w-full">
          <div className="bg-surface border border-border rounded-md p-6 sm:p-8 card-shadow flex flex-col items-start gap-3">
            <h1 className="text-[20px] font-semibold text-on-surface">Data karyawan tidak ditemukan</h1>
            <p className="text-[14px] text-on-surface-muted">Karyawan mungkin telah dihapus atau URL tidak valid.</p>
            <Link href="/master/employees" className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary text-[14px] font-medium">
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Karyawan</span>
            </Link>
          </div>
        </main>
      </AppShell>
    );
  }

  const companyName = companies.find((c) => c.id === employee.companyId)?.name ?? "—";
  const managerName = employee.managerId ? (employees.find((e) => e.id === employee.managerId)?.name ?? "—") : "Puncak Struktur";

  return (
    <AppShell breadcrumbs={[{ label: "Karyawan", href: "/master/employees" }, { label: employee.name }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {/* Profile Header Card */}
        <header className="bg-surface border border-border rounded-md p-4 sm:p-6 card-shadow flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <AvatarCircle initials={employee.initials} tone={employee.avatarTone} size="xl" />
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[20px] sm:text-[24px] leading-7 sm:leading-8 font-semibold tracking-[-0.3px] text-on-surface">{employee.name}</h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[12px] font-medium ${employee.active ? "bg-success-soft text-on-success-soft" : "bg-surface-muted text-on-surface-subtle"}`}>{employee.active ? "Aktif" : "Nonaktif"}</span>
              </div>
              <p className="text-[13px] sm:text-[14px] text-on-surface-muted">
                {employee.positionName} • {employee.departmentName} • {employee.areaName}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 w-full md:w-auto">
            <Can permission="master.manage">
              <button type="button" onClick={() => setEditDrawerOpen(true)} className="px-4 py-2 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
                Ubah
              </button>
            </Can>
            <Can permission="org.manage">
              <button type="button" onClick={() => setNewPlacementOpen(true)} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors">
                <Plus className="w-4.5 h-4.5" aria-hidden="true" />
                <span>Penempatan Baru</span>
              </button>
            </Can>
          </div>
        </header>

        {/* Tabs */}
        <div role="tablist" aria-label="Detail karyawan" className="border-b border-border flex items-center gap-6 overflow-x-auto whitespace-nowrap">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ringkasan"}
            onClick={() => setActiveTab("ringkasan")}
            className={`pb-3 border-b-2 text-[14px] transition-colors shrink-0 ${activeTab === "ringkasan" ? "border-primary text-primary font-semibold" : "border-transparent text-on-surface-muted hover:text-on-surface font-medium"}`}
          >
            Ringkasan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "riwayat"}
            onClick={() => setActiveTab("riwayat")}
            className={`pb-3 border-b-2 text-[14px] transition-colors shrink-0 ${activeTab === "riwayat" ? "border-primary text-primary font-semibold" : "border-transparent text-on-surface-muted hover:text-on-surface font-medium"}`}
          >
            Riwayat Penempatan
          </button>
        </div>

        {activeTab === "riwayat" ? (
          /* Vertical Timeline: Riwayat Penempatan */
          <section aria-label="Riwayat Penempatan" className="relative pl-6 sm:pl-7 flex flex-col gap-4 sm:gap-5 max-w-4xl">
            <div className="absolute left-2.5 sm:left-3 top-3 bottom-3 w-0.5 bg-border" aria-hidden="true" />

            {employeePlacements.length === 0 ? (
              <div className="bg-surface border border-border rounded-md p-5 sm:p-6 card-shadow flex flex-col items-start gap-2">
                <p className="text-[14px] font-medium text-on-surface">Belum ada riwayat penempatan</p>
                <p className="text-[13px] text-on-surface-muted">Tambahkan penempatan baru untuk menetapkan jabatan dan area kerja karyawan ini.</p>
              </div>
            ) : (
              employeePlacements.map((plc) => {
                const isActive = !plc.endDate;
                const dotColor = !isActive ? "bg-border-strong" : plc.type === "rangkap" ? "bg-accent" : "bg-success";

                return (
                  <article key={plc.id} className="relative bg-surface border border-border rounded-md p-4 sm:p-5 card-shadow flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
                    <span className={`absolute -left-5 sm:-left-7 top-6 w-3.5 h-3.5 rounded-full ring-4 ring-background ${dotColor}`} aria-hidden="true" />
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[16px] font-semibold text-on-surface">{plc.positionTitle}</h2>
                        <span className={`px-2.5 py-0.5 rounded-full text-[12px] font-medium ${plc.type === "utama" ? "bg-primary-soft text-on-primary-soft" : "bg-accent/20 text-on-accent"}`}>{plc.type === "utama" ? "Utama" : "Rangkap"}</span>
                        {isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[12px] font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                            <span>Aktif</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-on-surface-muted" aria-hidden="true" />
                            <span>Selesai</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[14px] text-on-surface-muted">
                        {plc.departmentName} • {plc.areaName}
                      </p>
                      <p className="text-[12px] text-on-surface-subtle tabular-nums">
                        {formatIsoDateToIndonesian(plc.startDate)} - {plc.endDate ? formatIsoDateToIndonesian(plc.endDate) : "sekarang"}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <Can permission="org.manage">
                        <button type="button" onClick={() => setEditingDatesPlacement(plc)} className="text-[12px] font-medium text-primary hover:text-primary-hover">
                          Ubah tanggal
                        </button>
                      </Can>
                      <Can permission="org.manage">
                        <button type="button" onClick={() => deletePlacement(plc.id)} className="text-[12px] font-medium text-danger hover:underline">
                          Hapus
                        </button>
                      </Can>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        ) : (
          /* Ringkasan Tab */
          <section aria-label="Ringkasan karyawan" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-surface border border-border rounded-md p-4 sm:p-6 card-shadow flex flex-col gap-4">
              <h2 className="text-[16px] font-semibold text-on-surface">Informasi Karyawan</h2>
              <dl className="grid grid-cols-1 gap-3 text-[14px]">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 pb-2.5 border-b border-border">
                  <dt className="text-[12px] sm:text-[14px] text-on-surface-muted">NIK</dt>
                  <dd className="font-mono text-on-surface tabular-nums">{employee.nik}</dd>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 pb-2.5 border-b border-border">
                  <dt className="text-[12px] sm:text-[14px] text-on-surface-muted">Email</dt>
                  <dd className="text-on-surface truncate">{employee.email}</dd>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 pb-2.5 border-b border-border">
                  <dt className="text-[12px] sm:text-[14px] text-on-surface-muted">Perusahaan</dt>
                  <dd className="text-on-surface">{companyName}</dd>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 pb-2.5 border-b border-border">
                  <dt className="text-[12px] sm:text-[14px] text-on-surface-muted">Area</dt>
                  <dd className="text-on-surface">{employee.areaName}</dd>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2">
                  <dt className="text-[12px] sm:text-[14px] text-on-surface-muted">Atasan langsung</dt>
                  <dd className="text-on-surface">{managerName}</dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-2 bg-surface border border-border rounded-md p-4 sm:p-6 card-shadow flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-semibold text-on-surface">Penilaian KPI Terkait</h2>
                <span className="text-[12px] text-on-surface-muted tabular-nums">{employeeAssessments.length} penilaian</span>
              </div>

              {employeeAssessments.length === 0 ? (
                <p className="text-[14px] text-on-surface-muted">Belum ada catatan penilaian KPI untuk karyawan ini.</p>
              ) : (
                <div className="divide-y divide-border">
                  {employeeAssessments.map((asmt) => (
                    <div key={asmt.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-col gap-0.5">
                        <Link href={`/penilaian/${asmt.id}`} className="text-[14px] font-semibold text-on-surface hover:text-primary">
                          {asmt.periodLabel}
                        </Link>
                        <span className="text-[12px] text-on-surface-muted">
                          Penilai: {asmt.evaluatorName} • Diperbarui {asmt.updatedAt}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <ScorePill score={asmt.totalScore} />
                        <StatusBadge status={asmt.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <EditEmployeeDrawer employee={editDrawerOpen ? employee : null} onClose={() => setEditDrawerOpen(false)} onSave={updateEmployeeProfile} onNavigatePlacements={() => setActiveTab("riwayat")} />

      {newPlacementOpen && <NewPlacementDrawer employeeId={employee.id} employeeName={employee.name} activeNodeIds={activePlacementNodeIds} onClose={() => setNewPlacementOpen(false)} />}

      {editingDatesPlacement && <EditPlacementDatesDrawer key={editingDatesPlacement.id} placement={editingDatesPlacement} onClose={() => setEditingDatesPlacement(null)} onSave={updatePlacementDates} />}
    </AppShell>
  );
}

export default function DetailKaryawanPage() {
  return (
    <Suspense
      fallback={
        <AppShell breadcrumbs={[{ label: "Karyawan", href: "/master/employees" }, { label: "Memuat..." }]}>
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <div className="h-32 rounded-md bg-surface border border-border animate-pulse" />
          </main>
        </AppShell>
      }
    >
      <DetailKaryawanInner />
    </Suspense>
  );
}
