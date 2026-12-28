"use client";

import { areaHooks, companyHooks, departmentHooks, positionHooks } from "@/hooks/use-master";
import { useDebounced } from "@/hooks/use-debounced";
import { usePaginated } from "@/hooks/use-paginated";
import { initialsOf } from "@/lib/api/auth";
import { mapGrant, type ApiGrant } from "@/lib/api/grants";
import { pageWindow } from "@/lib/pagination";
import { Can } from "@/components/Can";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Ban, Check, CheckCircle2, ChevronDown, Info, Network, Plus, Search, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RightDrawer } from "@/components/RightDrawer";
import { AvatarCircle } from "@/components/StatusBadge";
import { useCompanyLevelLimits, useGrantActions } from "@/hooks/use-grants";
import type { ActionResult } from "@/hooks/use-org";
import { useOrgData } from "@/hooks/use-org";
import { formatIsoDateToIndonesian } from "@/lib/kpi-calc";
import type { Company, SpecialAssessmentPermission } from "@/lib/types";

type ActiveTab = "izin-khusus" | "batas-level";

const HIERARCHY_LEVELS: Array<{ level: 1 | 2 | 3 | 4 | 5; title: string }> = [
  { level: 1, title: "Supervisor" },
  { level: 2, title: "Manager" },
  { level: 3, title: "Direktur" },
  { level: 4, title: "Kepala Divisi" },
  { level: 5, title: "Komisaris" },
];

function formatValidRange(from: string | null, until: string | null): string {
  if (from && until) {
    return `${formatIsoDateToIndonesian(from)} - ${formatIsoDateToIndonesian(until)}`;
  }
  if (from) {
    return `Mulai ${formatIsoDateToIndonesian(from)}`;
  }
  if (until) {
    return `Sampai ${formatIsoDateToIndonesian(until)}`;
  }
  return "Tanpa batas";
}

function getLevelExplanation(level: 1 | 2 | 3 | 4 | 5): React.ReactNode {
  if (level === 1) {
    return (
      <>
        Dengan batas <strong>1 level</strong>, hanya atasan langsung (Level 1) yang otomatis boleh menilai karyawan di bawahnya.
      </>
    );
  }
  if (level === 2) {
    return (
      <>
        Dengan batas <strong>2 level</strong>, atasan langsung (Level 1) dan atasan satu tingkat di atasnya (Level 2) otomatis boleh menilai karyawan di bawahnya.
      </>
    );
  }
  return (
    <>
      Dengan batas <strong>{level} level</strong>, atasan langsung (Level 1) hingga atasan {level} tingkat di atasnya (Level {level}) otomatis boleh menilai karyawan di bawahnya.
    </>
  );
}

interface PermissionFormProps {
  initialPermission: SpecialAssessmentPermission | null;
  onCancel: () => void;
  onSave: (data: Omit<SpecialAssessmentPermission, "id">) => Promise<ActionResult>;
}

function SpecialPermissionDrawerForm({ initialPermission, onCancel, onSave }: PermissionFormProps) {
  const { employees, orgNodes, companies, areas, departments, positions } = useOrgData();

  const activeNodes = useMemo(() => orgNodes.filter((n) => n.active), [orgNodes]);

  const [recipientType, setRecipientType] = useState<"karyawan" | "posisi">(initialPermission?.recipientType || "karyawan");
  const [recipientEmployeeId, setRecipientEmployeeId] = useState<string>(initialPermission?.recipientEmployeeId || "");
  const [recipientOrgNodeId, setRecipientOrgNodeId] = useState<string>(initialPermission?.recipientOrgNodeId || "");
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    if (!initialPermission) return "";
    if (initialPermission.recipientType === "posisi") {
      const node = orgNodes.find((n) => n.id === initialPermission.recipientOrgNodeId);
      const area = areas.find((a) => a.id === node?.areaId);
      return node ? `${node.title} • ${area?.name || ""}` : "";
    }
    const emp = employees.find((e) => e.id === initialPermission.recipientEmployeeId);
    return emp?.name || "";
  });
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [companyId, setCompanyId] = useState<string>(initialPermission?.companyId || companies[0]?.id || "");
  const [areaId, setAreaId] = useState<string>(initialPermission?.areaId || "");
  const [departmentId, setDepartmentId] = useState<string>(initialPermission?.departmentId || "");
  const [positionId, setPositionId] = useState<string>(initialPermission?.positionId || "");
  const [validFrom, setValidFrom] = useState<string>(initialPermission?.validFrom || "");
  const [validUntil, setValidUntil] = useState<string>(initialPermission?.validUntil || "");
  const [note, setNote] = useState<string>(initialPermission?.note || "");
  const [active, setActive] = useState<boolean>(initialPermission?.active ?? true);
  const [error, setError] = useState<string>("");

  const comboboxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Area di backend bersifat global (tidak per perusahaan)
  const companyAreas = areas;

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const selectedEmp = employees.find((e) => e.id === recipientEmployeeId);
    const isExactSelected = selectedEmp && selectedEmp.name.toLowerCase() === q;
    if (!q || isExactSelected) return employees.filter((e) => e.active);
    return employees.filter((e) => e.active && (e.name.toLowerCase().includes(q) || e.departmentName.toLowerCase().includes(q) || e.areaName.toLowerCase().includes(q)));
  }, [employees, searchQuery, recipientEmployeeId]);

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const selectedNode = activeNodes.find((n) => n.id === recipientOrgNodeId);
    const selectedArea = areas.find((a) => a.id === selectedNode?.areaId);
    const selectedLabel = selectedNode ? `${selectedNode.title} • ${selectedArea?.name || ""}` : "";
    const isExactSelected = selectedLabel.toLowerCase() === q;
    if (!q || isExactSelected) return activeNodes;
    return activeNodes.filter((node) => {
      const areaName = areas.find((a) => a.id === node.areaId)?.name || "";
      const deptName = departments.find((d) => d.id === node.departmentId)?.name || "";
      return node.title.toLowerCase().includes(q) || areaName.toLowerCase().includes(q) || deptName.toLowerCase().includes(q);
    });
  }, [activeNodes, areas, departments, searchQuery, recipientOrgNodeId]);

  const handleSwitchType = (nextType: "karyawan" | "posisi") => {
    setRecipientType(nextType);
    setError("");
    setDropdownOpen(false);
    if (nextType === "karyawan") {
      const emp = employees.find((e) => e.id === recipientEmployeeId);
      setSearchQuery(emp?.name || "");
    } else {
      const node = activeNodes.find((n) => n.id === recipientOrgNodeId);
      const area = areas.find((a) => a.id === node?.areaId);
      setSearchQuery(node ? `${node.title} • ${area?.name || ""}` : "");
    }
  };

  const handleCompanyChange = (nextCompanyId: string) => {
    setCompanyId(nextCompanyId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (recipientType === "karyawan" && !recipientEmployeeId) {
      setError("Pilih karyawan penerima izin terlebih dahulu.");
      return;
    }
    if (recipientType === "posisi" && !recipientOrgNodeId) {
      setError("Pilih posisi penerima izin terlebih dahulu.");
      return;
    }
    if (!companyId) {
      setError("Perusahaan cakupan wajib dipilih.");
      return;
    }
    if (validFrom && validUntil && validUntil < validFrom) {
      setError("Tanggal selesai tidak boleh lebih awal dari tanggal mulai.");
      return;
    }

    setError("");
    const res = await onSave({
      recipientType,
      recipientEmployeeId: recipientType === "karyawan" ? recipientEmployeeId : undefined,
      recipientOrgNodeId: recipientType === "posisi" ? recipientOrgNodeId : undefined,
      companyId,
      areaId: areaId || null,
      departmentId: departmentId || null,
      positionId: positionId || null,
      validFrom: validFrom || null,
      validUntil: validUntil || null,
      note: note.trim(),
      active,
    });
    if (!res.ok) setError(res.error || "Gagal menyimpan izin menilai."); // drawer tetap terbuka
  };

  return (
    <form id="special-permission-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
      {error && (
        <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
          {error}
        </div>
      )}

      {/* Segmented: Penerima: Karyawan | Posisi */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-[12px] font-medium text-on-surface">Penerima</legend>
        <div className="grid grid-cols-2 p-1 rounded-lg bg-surface-muted border border-border gap-1">
          <button
            type="button"
            aria-pressed={recipientType === "karyawan"}
            onClick={() => handleSwitchType("karyawan")}
            className={`py-1.5 px-3 rounded text-[12px] font-medium text-center transition-colors ${recipientType === "karyawan" ? "bg-surface text-on-surface shadow-sm" : "text-on-surface-subtle hover:text-on-surface"}`}
          >
            Karyawan
          </button>
          <button
            type="button"
            aria-pressed={recipientType === "posisi"}
            onClick={() => handleSwitchType("posisi")}
            className={`py-1.5 px-3 rounded text-[12px] font-medium text-center transition-colors ${recipientType === "posisi" ? "bg-surface text-on-surface shadow-sm" : "text-on-surface-subtle hover:text-on-surface"}`}
          >
            Posisi
          </button>
        </div>
      </fieldset>

      {/* Searchable select for recipient */}
      <div ref={comboboxRef} className="flex flex-col gap-1.5 relative">
        <label htmlFor="izin-penerima" className="text-[12px] font-medium text-on-surface">
          {recipientType === "karyawan" ? "Pilih karyawan" : "Pilih posisi"}
        </label>
        <div className="relative">
          <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            id="izin-penerima"
            type="text"
            value={searchQuery}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              const nextVal = e.target.value;
              setSearchQuery(nextVal);
              if (!nextVal.trim()) {
                if (recipientType === "karyawan") setRecipientEmployeeId("");
                else setRecipientOrgNodeId("");
              }
              setDropdownOpen(true);
            }}
            placeholder={recipientType === "karyawan" ? "Cari nama karyawan..." : "Cari posisi atau cabang..."}
            className="w-full pl-9 pr-9 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
          <button type="button" aria-label="Buka daftar pilihan" onClick={() => setDropdownOpen((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-on-surface-muted hover:text-on-surface">
            <ChevronDown className="w-4.5 h-4.5" aria-hidden="true" />
          </button>
        </div>

        {dropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-1 z-30 max-h-56 overflow-y-auto rounded-lg border border-border bg-surface shadow-lg py-1">
            {recipientType === "karyawan" ? (
              filteredEmployees.length === 0 ? (
                <div className="px-3 py-2.5 text-[12px] text-on-surface-muted">Karyawan tidak ditemukan.</div>
              ) : (
                filteredEmployees.map((emp) => {
                  const selected = emp.id === recipientEmployeeId;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => {
                        setRecipientEmployeeId(emp.id);
                        setSearchQuery(emp.name);
                        setDropdownOpen(false);
                        setError("");
                      }}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-subtle transition-colors ${selected ? "bg-primary-soft/50" : ""}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="sm" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-on-surface truncate">{emp.name}</p>
                          <p className="text-[11px] text-on-surface-muted truncate">
                            {emp.positionName} • {emp.areaName}
                          </p>
                        </div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-primary shrink-0" />}
                    </button>
                  );
                })
              )
            ) : filteredNodes.length === 0 ? (
              <div className="px-3 py-2.5 text-[12px] text-on-surface-muted">Posisi tidak ditemukan.</div>
            ) : (
              filteredNodes.map((node) => {
                const selected = node.id === recipientOrgNodeId;
                const area = areas.find((a) => a.id === node.areaId);
                const dept = departments.find((d) => d.id === node.departmentId);
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => {
                      setRecipientOrgNodeId(node.id);
                      setSearchQuery(`${node.title} • ${area?.name || ""}`);
                      setDropdownOpen(false);
                      setError("");
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-subtle transition-colors ${selected ? "bg-primary-soft/50" : ""}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-primary-soft text-on-primary-soft flex items-center justify-center shrink-0">
                        <Network className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-on-surface truncate">{node.title}</p>
                        <p className="text-[11px] text-on-surface-muted truncate">
                          {dept?.name || ""} • {area?.name || ""}
                        </p>
                      </div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-primary shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Section: Cakupan karyawan yang boleh dinilai */}
      <section className="flex flex-col gap-3 pt-4 border-t border-border">
        <h3 className="text-[14px] font-semibold text-on-surface">Cakupan karyawan yang boleh dinilai</h3>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="izin-perusahaan" className="text-[12px] font-medium text-on-surface">
            Perusahaan <span className="text-danger">*</span>
          </label>
          <select
            id="izin-perusahaan"
            value={companyId}
            onChange={(e) => handleCompanyChange(e.target.value)}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="izin-area" className="text-[12px] font-medium text-on-surface">
              Area
            </label>
            <select
              id="izin-area"
              value={areaId}
              onChange={(e) => setAreaId(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="">Semua</option>
              {companyAreas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="izin-departemen" className="text-[12px] font-medium text-on-surface">
              Departemen
            </label>
            <select
              id="izin-departemen"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="">Semua</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="izin-jabatan" className="text-[12px] font-medium text-on-surface">
            Jabatan <span className="text-on-surface-muted font-normal">(opsional)</span>
          </label>
          <select
            id="izin-jabatan"
            value={positionId}
            onChange={(e) => setPositionId(e.target.value)}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          >
            <option value="">Semua</option>
            {positions
              .filter((p) => p.active || p.id === positionId)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.level ? ` (${p.level})` : ""}
                </option>
              ))}
          </select>
        </div>
      </section>

      {/* Section: Masa berlaku */}
      <section className="flex flex-col gap-3 pt-4 border-t border-border">
        <h3 className="text-[14px] font-semibold text-on-surface">Masa berlaku</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="izin-dari" className="text-[12px] font-medium text-on-surface">
              Berlaku dari
            </label>
            <input
              id="izin-dari"
              type="date"
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="izin-sampai" className="text-[12px] font-medium text-on-surface">
              Berlaku sampai
            </label>
            <input
              id="izin-sampai"
              type="date"
              min={validFrom || undefined}
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
        </div>
      </section>

      {/* Catatan */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="izin-catatan" className="text-[12px] font-medium text-on-surface">
          Catatan
        </label>
        <textarea
          id="izin-catatan"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Tambahkan alasan atau konteks pemberian izin..."
          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
        />
      </div>

      {/* Toggle Aktif */}
      <div className="pt-3 border-t border-border flex items-center justify-between gap-4">
        <div className="flex flex-col">
          <span className="text-[14px] font-semibold text-on-surface">Aktif</span>
          <span className="text-[12px] text-on-surface-muted">Izin langsung berlaku sesuai tanggal</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={active}
          aria-label="Status aktif izin"
          onClick={() => setActive((v) => !v)}
          className={`relative inline-flex items-center w-11 h-6 rounded-full transition-colors shrink-0 ${active ? "bg-primary" : "bg-surface-muted border border-border-strong"}`}
        >
          <span className={`inline-block w-5 h-5 rounded-full bg-surface shadow-sm transition-transform ${active ? "translate-x-5" : "translate-x-0.5"}`} />
        </button>
      </div>

      {/* Hidden submit button so Enter works inside form, visible footer rendered via RightDrawer */}
      <button type="submit" className="hidden" aria-hidden="true" />
      <div className="sr-only">
        <button type="button" onClick={onCancel}>
          Batal
        </button>
      </div>
    </form>
  );
}

interface LevelLimitFormProps {
  company: Company;
  initialLimit: 1 | 2 | 3 | 4 | 5;
  onSave: (limit: 1 | 2 | 3 | 4 | 5) => void;
}

function LevelLimitDrawerForm({ company, initialLimit, onSave }: LevelLimitFormProps) {
  const [draftLimit, setDraftLimit] = useState<1 | 2 | 3 | 4 | 5>(initialLimit);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draftLimit);
  };

  return (
    <form id="level-limit-form" onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <label htmlFor="level-slider" className="text-[12px] font-medium text-on-surface">
            Batas maksimal level atasan
          </label>
          <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[14px] font-semibold tabular-nums">{draftLimit} level</span>
        </div>

        {/* Stepper Buttons 1-5 */}
        <div className="grid grid-cols-5 gap-2">
          {([1, 2, 3, 4, 5] as const).map((lvl) => {
            const pressed = draftLimit === lvl;
            return (
              <button
                key={lvl}
                type="button"
                aria-pressed={pressed}
                onClick={() => setDraftLimit(lvl)}
                className={`py-2 rounded-lg border text-[14px] font-semibold tabular-nums transition-colors ${pressed ? "border-primary bg-primary text-on-primary" : "border-border bg-surface hover:bg-surface-subtle text-on-surface"}`}
              >
                {lvl}
              </button>
            );
          })}
        </div>

        <input id="level-slider" type="range" min={1} max={5} step={1} value={draftLimit} onChange={(e) => setDraftLimit(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)} className="w-full accent-primary cursor-pointer" />
        <div className="flex justify-between text-[12px] text-on-surface-muted tabular-nums">
          <span>1 level</span>
          <span>3 level</span>
          <span>5 level</span>
        </div>
      </div>

      {/* Live Explanation Text */}
      <div className="rounded-lg bg-info-soft border border-info/20 px-4 py-3.5 flex items-start gap-2.5 text-on-info-soft">
        <Info className="w-4.5 h-4.5 text-info shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-[14px] leading-5 text-pretty">{getLevelExplanation(draftLimit)}</p>
      </div>

      <span className="sr-only">{company.name}</span>
    </form>
  );
}

const PAGE_SIZE = 10;
const PAGE_BUTTON = "px-2.5 py-1.5 rounded-lg border border-border bg-surface text-[12px] font-medium text-on-surface hover:bg-surface-muted disabled:text-on-surface-muted disabled:cursor-not-allowed";

export default function IzinMenilaiPage() {
  // daftar pendek untuk label cakupan
  const companies = companyHooks.useList().data ?? [];
  const areas = areaHooks.useList().data ?? [];
  const departments = departmentHooks.useList().data ?? [];
  const positions = positionHooks.useList().data ?? [];

  // daftar izin: pencarian dan paginasi dikerjakan server
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search.trim());
  const params = { page, per_page: PAGE_SIZE, search: debouncedSearch || undefined };
  const grantsQ = usePaginated<ApiGrant, ApiGrant>(["kpi", "assessor-grants", params], "/kpi/assessor-grants", params, (g) => g);
  const rows = grantsQ.data?.rows ?? [];
  const specialPermissions = rows.map(mapGrant);
  const total = grantsQ.data?.total ?? 0;
  const totalPages = grantsQ.data?.lastPage ?? 1;
  const safePage = Math.min(page, totalPages);
  if (grantsQ.data && !grantsQ.isPlaceholderData && page > totalPages) setPage(totalPages);

  // penerima izin diambil dari baris di halaman ini, tanpa memuat seluruh karyawan
  const employees = rows.flatMap((g) => (g.assessor_employee ? [{ id: g.assessor_employee.id, name: g.assessor_employee.name, initials: initialsOf(g.assessor_employee.name), avatarTone: "info" as const }] : []));
  const orgNodes = rows.flatMap((g) => (g.assessor_node ? [{ id: g.assessor_node.id, title: g.assessor_node.name || g.assessor_node.position?.name || "Posisi", areaId: g.assessor_node.branch_id }] : []));
  const limitsQ = useCompanyLevelLimits(companies);
  const companyLevelLimits = limitsQ.data;
  const { createGrant, updateGrant, deleteGrant, saveLevelLimit } = useGrantActions();

  const [activeTab, setActiveTab] = useState<ActiveTab>("izin-khusus");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingPermission, setEditingPermission] = useState<SpecialAssessmentPermission | null>(null);
  const [pendingDeletePerm, setPendingDeletePerm] = useState<SpecialAssessmentPermission | null>(null);
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);

  const openCreateDrawer = () => {
    setEditingPermission(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (perm: SpecialAssessmentPermission) => {
    setEditingPermission(perm);
    setDrawerOpen(true);
  };

  const closePermissionDrawer = () => {
    setDrawerOpen(false);
    setEditingPermission(null);
  };

  const handleSavePermission = async (data: Omit<SpecialAssessmentPermission, "id">): Promise<ActionResult> => {
    const res = editingPermission ? await updateGrant(editingPermission.id, data) : await createGrant(data);
    if (res.ok) closePermissionDrawer(); // gagal: pesan tampil di dalam drawer
    return res;
  };

  const editingCompany = useMemo(() => companies.find((c) => c.id === editingCompanyId) || null, [companies, editingCompanyId]);

  const getCompanyLimit = (companyId: string): 1 | 2 | 3 | 4 | 5 => {
    return companyLevelLimits.find((c) => c.companyId === companyId)?.maxLevel ?? 2; // default backend: 2
  };

  const getRecipientDisplayName = (perm: SpecialAssessmentPermission) => {
    if (perm.recipientType === "karyawan") {
      return employees.find((e) => e.id === perm.recipientEmployeeId)?.name || "Karyawan";
    }
    const node = orgNodes.find((n) => n.id === perm.recipientOrgNodeId);
    const area = areas.find((a) => a.id === node?.areaId);
    return node ? `${node.title} • ${area?.name || ""}` : "Posisi Struktur";
  };

  return (
    <AppShell breadcrumbs={[{ label: "Struktur Organisasi" }, { label: "Izin Menilai" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {(grantsQ.isPending || limitsQ.isPending) && (
          <p role="status" className="text-[13px] text-on-surface-muted">
            Memuat izin menilai...
          </p>
        )}
        {(grantsQ.error || limitsQ.error) && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {grantsQ.error?.message ?? limitsQ.error}
          </div>
        )}

        {/* Page Header */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1 max-w-2xl">
            <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">Izin Menilai</h1>
            <p className="text-[14px] leading-5 text-on-surface-muted text-pretty">Atasan langsung sampai beberapa level di atas otomatis boleh menilai. Izin khusus menambah pengecualian, misalnya HR.</p>
          </div>

          {activeTab === "izin-khusus" && (
            <Can permission="org.manage">
              <button
                type="button"
                onClick={openCreateDrawer}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors shrink-0"
              >
                <Plus className="w-4.5 h-4.5" aria-hidden="true" />
                <span>Izin Baru</span>
              </button>
            </Can>
          )}
        </header>

        {/* Tabs */}
        <div role="tablist" aria-label="Pengaturan izin menilai" className="border-b border-border flex items-center gap-6 overflow-x-auto whitespace-nowrap">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "izin-khusus"}
            onClick={() => setActiveTab("izin-khusus")}
            className={`pb-3 border-b-2 text-[14px] transition-colors shrink-0 ${activeTab === "izin-khusus" ? "border-primary text-primary font-semibold" : "border-transparent text-on-surface-muted hover:text-on-surface font-medium"}`}
          >
            Izin Khusus
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "batas-level"}
            onClick={() => setActiveTab("batas-level")}
            className={`pb-3 border-b-2 text-[14px] transition-colors shrink-0 ${activeTab === "batas-level" ? "border-primary text-primary font-semibold" : "border-transparent text-on-surface-muted hover:text-on-surface font-medium"}`}
          >
            Batas Level Atasan
          </button>
        </div>

        {/* Tab Panel 1: Izin Khusus */}
        {activeTab === "izin-khusus" && (
          <>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari penerima atau catatan"
              aria-label="Cari izin menilai"
              className="w-full sm:w-80 h-10 px-3 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
            <section className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
              {specialPermissions.length === 0 ? (
                <div className="px-6 py-14 text-center flex flex-col items-center gap-3">
                  <p className="text-[15px] font-semibold text-on-surface">Belum ada izin menilai khusus</p>
                  <p className="text-[13px] text-on-surface-muted max-w-md">Tambahkan izin khusus agar HR atau posisi tertentu dapat menilai karyawan di luar jalur atasan langsung.</p>
                  <Can permission="org.manage">
                    <button type="button" onClick={openCreateDrawer} className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[13px] font-medium transition-colors">
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Izin Baru</span>
                    </button>
                  </Can>
                </div>
              ) : (
                <>
                  {/* Mobile Card List */}
                  <div className="md:hidden divide-y divide-border">
                    {specialPermissions.map((perm) => {
                      const emp = perm.recipientType === "karyawan" ? employees.find((e) => e.id === perm.recipientEmployeeId) : undefined;
                      const node = perm.recipientType === "posisi" ? orgNodes.find((n) => n.id === perm.recipientOrgNodeId) : undefined;
                      const nodeArea = node ? areas.find((a) => a.id === node.areaId) : undefined;

                      const companyName = companies.find((c) => c.id === perm.companyId)?.name || "Semua perusahaan";
                      const areaLabel = perm.areaId ? areas.find((a) => a.id === perm.areaId)?.name || "Area" : "Semua area";
                      const deptLabel = perm.departmentId ? departments.find((d) => d.id === perm.departmentId)?.name || "Departemen" : "Semua departemen";
                      const posLabel = perm.positionId ? positions.find((p) => p.id === perm.positionId)?.name || "Jabatan" : "Semua jabatan";

                      return (
                        <article key={perm.id} className="p-4 flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-2">
                            {perm.recipientType === "karyawan" ? (
                              <div className="flex items-center gap-2.5 min-w-0">
                                <AvatarCircle initials={emp?.initials || "KR"} tone={emp?.avatarTone || "info"} size="md" />
                                <span className="text-[14px] font-semibold text-on-surface truncate">{emp?.name || "Karyawan"}</span>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-soft text-on-primary-soft text-[12px] font-medium">
                                <Network className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>
                                  {node?.title || "Posisi"} • {nodeArea?.name || "Semua area"}
                                </span>
                              </span>
                            )}
                            {perm.active ? (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[11px] font-medium shrink-0">Aktif</span>
                            ) : (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-medium shrink-0">Nonaktif</span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold">{companyName}</span>
                            <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold">{areaLabel}</span>
                            <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold">{deptLabel}</span>
                            <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold">{posLabel}</span>
                          </div>

                          <div className="text-[12px] text-on-surface-subtle flex flex-col gap-1">
                            <p className="tabular-nums">
                              <span className="text-on-surface-muted">Berlaku: </span>
                              {formatValidRange(perm.validFrom, perm.validUntil)}
                            </p>
                            {perm.note && <p>{perm.note}</p>}
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                            <Can permission="org.manage">
                              <button type="button" onClick={() => openEditDrawer(perm)} className="px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-subtle text-on-surface text-[12px] font-medium">
                                Ubah
                              </button>
                            </Can>
                            <Can permission="org.manage">
                              <button type="button" onClick={() => setPendingDeletePerm(perm)} className="px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-danger-soft text-danger text-[12px] font-medium">
                                Hapus
                              </button>
                            </Can>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <div className="hidden md:block w-full overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-surface-subtle border-b border-border">
                        <tr>
                          <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                            Penerima
                          </th>
                          <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                            Cakupan
                          </th>
                          <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                            Berlaku
                          </th>
                          <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                            Catatan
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
                        {specialPermissions.map((perm) => {
                          const emp = perm.recipientType === "karyawan" ? employees.find((e) => e.id === perm.recipientEmployeeId) : undefined;
                          const node = perm.recipientType === "posisi" ? orgNodes.find((n) => n.id === perm.recipientOrgNodeId) : undefined;
                          const nodeArea = node ? areas.find((a) => a.id === node.areaId) : undefined;

                          const companyName = companies.find((c) => c.id === perm.companyId)?.name || "Semua perusahaan";
                          const areaLabel = perm.areaId ? areas.find((a) => a.id === perm.areaId)?.name || "Area" : "Semua area";
                          const deptLabel = perm.departmentId ? departments.find((d) => d.id === perm.departmentId)?.name || "Departemen" : "Semua departemen";
                          const posLabel = perm.positionId ? positions.find((p) => p.id === perm.positionId)?.name || "Jabatan" : "Semua jabatan";

                          return (
                            <tr key={perm.id} className="hover:bg-surface-subtle/50 transition-colors">
                              <td className="px-5 py-4 whitespace-nowrap">
                                {perm.recipientType === "karyawan" ? (
                                  <div className="flex items-center gap-2.5">
                                    <AvatarCircle initials={emp?.initials || "KR"} tone={emp?.avatarTone || "info"} size="md" />
                                    <span className="text-[14px] font-semibold text-on-surface">{emp?.name || "Karyawan"}</span>
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-soft text-on-primary-soft text-[12px] font-medium">
                                    <Network className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    <span>
                                      {node?.title || "Posisi"} • {nodeArea?.name || "Semua area"}
                                    </span>
                                  </span>
                                )}
                              </td>

                              <td className="px-5 py-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold">{companyName}</span>
                                  <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold">{areaLabel}</span>
                                  <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold">{deptLabel}</span>
                                  <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold">{posLabel}</span>
                                </div>
                              </td>

                              <td className="px-5 py-4 text-[12px] text-on-surface-subtle tabular-nums whitespace-nowrap">{formatValidRange(perm.validFrom, perm.validUntil)}</td>

                              <td className="px-5 py-4 text-[12px] text-on-surface-subtle max-w-xs">{perm.note || "—"}</td>

                              <td className="px-5 py-4 whitespace-nowrap">
                                {perm.active ? (
                                  <span className="inline-flex px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[12px] font-medium">Aktif</span>
                                ) : (
                                  <span className="inline-flex px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">Nonaktif</span>
                                )}
                              </td>

                              <td className="px-5 py-4 text-right whitespace-nowrap">
                                <Can permission="org.manage">
                                  <button type="button" onClick={() => openEditDrawer(perm)} className="text-on-surface-subtle hover:text-on-surface text-[12px] font-medium mr-3 transition-colors">
                                    Ubah
                                  </button>
                                </Can>
                                <Can permission="org.manage">
                                  <button type="button" onClick={() => setPendingDeletePerm(perm)} className="text-danger hover:underline text-[12px] font-medium transition-colors">
                                    Hapus
                                  </button>
                                </Can>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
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
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-medium tabular-nums ${n === safePage ? "bg-primary text-on-primary" : "border border-border bg-surface text-on-surface"}`}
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
          </>
        )}

        {/* Tab Panel 2: Batas Level Atasan */}
        {activeTab === "batas-level" && (
          <section className="flex flex-col gap-5 max-w-4xl">
            {companies.map((company) => {
              const limit = getCompanyLimit(company.id);
              const visibleSteps = HIERARCHY_LEVELS.slice(0, Math.min(5, Math.max(3, limit + 1)));

              return (
                <article key={company.id} className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex flex-col gap-1">
                      <h2 className="text-[15px] sm:text-[16px] font-semibold text-on-surface">
                        {company.name}: atasan sampai {limit} level di atas boleh menilai
                      </h2>
                      <p className="text-[12px] text-on-surface-muted">{limit === 1 ? "Hanya atasan langsung (Level 1) yang otomatis boleh menilai." : "Berlaku otomatis untuk seluruh hierarki bagan struktur perusahaan ini."}</p>
                    </div>
                    <Can permission="org.manage">
                      <button
                        type="button"
                        onClick={() => setEditingCompanyId(company.id)}
                        className="w-full sm:w-auto px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors shrink-0"
                      >
                        Ubah
                      </button>
                    </Can>
                  </div>

                  {/* Hierarchy Illustration */}
                  <div className="rounded-xl bg-surface-subtle border border-border p-3 sm:p-4 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-3">
                    {/* Target: Staf */}
                    <div className="px-3.5 py-2 rounded-lg border border-border bg-surface flex items-center gap-2">
                      <User className="w-4.5 h-4.5 text-on-surface-subtle shrink-0" aria-hidden="true" />
                      <div className="flex flex-col">
                        <span className="text-[14px] font-semibold text-on-surface">Staf</span>
                        <span className="text-[12px] text-on-surface-muted">Karyawan dinilai</span>
                      </div>
                    </div>

                    {visibleSteps.map((step) => {
                      const allowed = step.level <= limit;
                      return (
                        <React.Fragment key={step.level}>
                          <ArrowRight className="w-4.5 h-4.5 text-on-surface-muted shrink-0 self-center rotate-90 sm:rotate-0" aria-hidden="true" />
                          {allowed ? (
                            <div className="px-3.5 py-2 rounded-lg border border-primary bg-primary-soft/60 flex items-center gap-2">
                              <CheckCircle2 className="w-4.5 h-4.5 text-primary shrink-0" aria-hidden="true" />
                              <div className="flex flex-col">
                                <span className="text-[14px] font-semibold text-on-primary-soft">{step.title}</span>
                                <span className="text-[12px] text-primary">Level {step.level} • Boleh menilai</span>
                              </div>
                            </div>
                          ) : (
                            <div className="px-3.5 py-2 rounded-lg border border-border bg-surface-muted/60 flex items-center gap-2 opacity-60">
                              <Ban className="w-4.5 h-4.5 text-on-surface-muted shrink-0" aria-hidden="true" />
                              <div className="flex flex-col">
                                <span className="text-[14px] font-semibold text-on-surface-muted">{step.title}</span>
                                <span className="text-[12px] text-on-surface-muted">Level {step.level} • Tidak otomatis</span>
                              </div>
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Drawer: Izin Baru / Ubah Izin */}
      <RightDrawer
        open={drawerOpen}
        onClose={closePermissionDrawer}
        title={editingPermission ? "Ubah Izin" : "Izin Baru"}
        description="Berikan izin menilai khusus untuk karyawan atau posisi."
        footer={
          <>
            <button type="button" onClick={closePermissionDrawer} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
              Batal
            </button>
            <button type="submit" form="special-permission-form" className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors">
              Simpan
            </button>
          </>
        }
      >
        {drawerOpen && <SpecialPermissionDrawerForm key={editingPermission?.id || "new-permission"} initialPermission={editingPermission} onCancel={closePermissionDrawer} onSave={handleSavePermission} />}
      </RightDrawer>

      {/* Drawer: Ubah Batas Level Atasan */}
      <RightDrawer
        open={Boolean(editingCompany)}
        onClose={() => setEditingCompanyId(null)}
        title="Ubah Batas Level Atasan"
        description={editingCompany?.name}
        footer={
          <>
            <button type="button" onClick={() => setEditingCompanyId(null)} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
              Batal
            </button>
            <button type="submit" form="level-limit-form" className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors">
              Simpan
            </button>
          </>
        }
      >
        {editingCompany && (
          <LevelLimitDrawerForm
            key={editingCompany.id}
            company={editingCompany}
            initialLimit={getCompanyLimit(editingCompany.id)}
            onSave={async (limit) => {
              const res = await saveLevelLimit(editingCompany.id, editingCompany.name, limit);
              if (res.ok) setEditingCompanyId(null);
            }}
          />
        )}
      </RightDrawer>

      {/* Delete Confirmation Modal */}
      {pendingDeletePerm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4" onClick={() => setPendingDeletePerm(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="delete-perm-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-xl bg-surface border border-border shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <h2 id="delete-perm-title" className="text-[16px] font-semibold text-on-surface">
                Hapus Izin Khusus
              </h2>
              <p className="text-[14px] text-on-surface-subtle">
                Yakin ingin menghapus izin menilai khusus untuk <strong className="text-on-surface">{getRecipientDisplayName(pendingDeletePerm)}</strong>?
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button type="button" onClick={() => setPendingDeletePerm(null)} className="px-4 py-2 rounded-lg border border-border bg-surface hover:bg-surface-subtle text-[14px] font-medium text-on-surface transition-colors">
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await deleteGrant(pendingDeletePerm.id);
                  if (res.ok) setPendingDeletePerm(null); // gagal: toast tampil, dialog tetap terbuka
                }}
                className="px-4 py-2 rounded-lg bg-danger hover:opacity-90 text-on-danger text-[14px] font-medium transition-opacity"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
