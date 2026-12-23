"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronDown, Info, Search } from "lucide-react";
import { usePerforma } from "@/context/PerformaContext";
import { useAssessableEmployees, useAssessmentActions, useAssessments } from "@/hooks/use-assessments";
import { useIndicatorTemplates } from "@/hooks/use-indicators";
import { MONTH_NAMES, monthName, monthNumber } from "@/lib/api/assessments";
import { RightDrawer } from "./RightDrawer";
import { AvatarCircle } from "./StatusBadge";

const NOW = new Date();
const CURRENT_YEAR = NOW.getFullYear();
const CURRENT_MONTH = NOW.getMonth() + 1;
const YEARS = [CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2];

export function NewAssessmentDrawer() {
  const router = useRouter();
  const { newAssessmentOpen, closeNewAssessmentDrawer } = usePerforma();
  const { createAssessment } = useAssessmentActions();

  // data baru diminta saat drawer dibuka, bukan di setiap halaman
  const assessableQ = useAssessableEmployees({ enabled: newAssessmentOpen });
  const authorizedEmployees = assessableQ.data;

  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [empSearch, setEmpSearch] = useState("");
  const [month, setMonth] = useState(monthName(CURRENT_MONTH));
  const [year, setYear] = useState(CURRENT_YEAR);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const [note, setNote] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const effectiveEmp = useMemo(() => {
    return authorizedEmployees.find((e) => e.id === selectedEmpId) || authorizedEmployees[0];
  }, [authorizedEmployees, selectedEmpId]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return authorizedEmployees;
    return authorizedEmployees.filter((e) => e.name.toLowerCase().includes(q) || e.departmentName.toLowerCase().includes(q) || e.areaName.toLowerCase().includes(q));
  }, [authorizedEmployees, empSearch]);

  // bulan di masa depan tidak boleh dinilai (aturan backend)
  const availableMonths = useMemo(() => (year === CURRENT_YEAR ? MONTH_NAMES.slice(0, CURRENT_MONTH) : MONTH_NAMES), [year]);

  // penilaian pada periode ini (sesuai hak akses) untuk mendeteksi duplikat lebih awal
  const periodQ = useAssessments({ month: monthNumber(month), year }, { enabled: newAssessmentOpen });
  const isDuplicate = useMemo(() => !!effectiveEmp && (periodQ.data ?? []).some((a) => a.employeeId === effectiveEmp.id), [periodQ.data, effectiveEmp]);

  // pratinjau indikator aktif (hanya bila akun boleh melihat indikator)
  const templatesQ = useIndicatorTemplates({ enabled: newAssessmentOpen });
  const matchedTemplate = useMemo(() => {
    if (!effectiveEmp) return null;
    return (templatesQ.data ?? []).find((t) => t.status === "aktif" && t.companyId === effectiveEmp.companyId && t.areaId === effectiveEmp.areaId && t.departmentId === effectiveEmp.departmentId && t.positionId === effectiveEmp.positionId) ?? null;
  }, [templatesQ.data, effectiveEmp]);
  // hanya diblokir bila daftar indikator berhasil dimuat dan memang tidak ada yang cocok
  const noIndicator = !!effectiveEmp && !!templatesQ.data && !matchedTemplate;
  const blocked = isDuplicate || noIndicator || saving;

  const handleClose = () => {
    setDropdownOpen(false);
    setSubmitAttempted(false);
    setEmpSearch("");
    closeNewAssessmentDrawer();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setServerError("");
    if (!effectiveEmp || blocked) return;

    setSaving(true);
    const res = await createAssessment({
      employeeId: effectiveEmp.id,
      employeeName: effectiveEmp.name,
      month: monthNumber(month),
      year,
      note,
    });
    setSaving(false);

    if (!res.ok) {
      setServerError(res.error); // mis. 409 duplikat / 422 belum ada indikator aktif
      return;
    }
    setNote("");
    setSubmitAttempted(false);
    setDropdownOpen(false);
    closeNewAssessmentDrawer();
    router.push(`/assessment/${res.id}`);
  };

  return (
    <RightDrawer
      open={newAssessmentOpen}
      onClose={handleClose}
      title="Penilaian Baru"
      description="Pilih karyawan dan periode. Indikator dipilih otomatis sesuai jabatan."
      footer={
        <>
          <button type="button" onClick={handleClose} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
            Batal
          </button>
          <button
            type="submit"
            form="new-assessment-form"
            disabled={blocked}
            className={`px-4 py-2 rounded-lg text-[14px] font-medium transition-colors ${blocked ? "bg-surface-muted text-on-surface-muted cursor-not-allowed" : "bg-primary hover:bg-primary-hover text-on-primary"}`}
          >
            {saving ? "Membuat..." : "Buat & Isi Nilai"}
          </button>
        </>
      }
    >
      <form id="new-assessment-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.4px] text-on-surface-muted">DATA KARYAWAN &amp; PERIODE</p>

          {/* Searchable Karyawan Select */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-on-surface">
              Karyawan <span className="text-danger">*</span>
            </label>

            <div className={`rounded-lg border bg-surface transition-colors ${isDuplicate ? "border-danger" : "border-border focus-within:border-primary"}`}>
              <button type="button" onClick={() => setDropdownOpen((v) => !v)} className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left">
                {effectiveEmp ? (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarCircle initials={effectiveEmp.initials} tone={effectiveEmp.avatarTone} size="sm" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-[14px] font-semibold text-on-surface truncate">{effectiveEmp.name}</span>
                      <span className="text-[12px] text-on-surface-muted truncate">
                        {effectiveEmp.positionName} • {effectiveEmp.departmentName} • {effectiveEmp.areaName}
                      </span>
                    </div>
                  </div>
                ) : (
                  <span className="text-[14px] text-on-surface-muted">Pilih karyawan...</span>
                )}
                <ChevronDown className={`w-4 h-4 text-on-surface-muted shrink-0 transition-transform ${dropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {dropdownOpen && (
                <div className="border-t border-border bg-surface-subtle p-2 flex flex-col gap-1.5 max-h-56 overflow-y-auto">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={empSearch}
                      onChange={(e) => setEmpSearch(e.target.value)}
                      placeholder="Cari nama atau departemen..."
                      className="w-full pl-8 pr-2.5 py-1.5 rounded border border-border bg-surface text-[13px] text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                  {filteredEmployees.map((emp) => {
                    const active = effectiveEmp?.id === emp.id;
                    const alreadyExists = (periodQ.data ?? []).some((a) => a.employeeId === emp.id);
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => {
                          setSelectedEmpId(emp.id);
                          setDropdownOpen(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded flex items-center justify-between gap-2 text-left transition-colors ${active ? "bg-primary-soft" : "hover:bg-surface"}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AvatarCircle initials={emp.initials} tone={active ? "primary" : emp.avatarTone} size="sm" />
                          <div className="flex flex-col min-w-0">
                            <span className={`text-[12px] font-medium truncate ${active ? "text-on-primary-soft" : "text-on-surface"}`}>{emp.name}</span>
                            <span className="text-[11px] text-on-surface-muted truncate">
                              {emp.positionName} • {emp.departmentName} • {emp.areaName}
                            </span>
                          </div>
                        </div>
                        {alreadyExists && <span className="text-[11px] text-on-surface-muted shrink-0">Sudah ada</span>}
                      </button>
                    );
                  })}
                  {filteredEmployees.length === 0 && <p className="text-[12px] text-on-surface-muted px-2 py-3 text-center">Tidak ada karyawan yang cocok.</p>}
                </div>
              )}
            </div>

            {serverError && (
              <p role="alert" className="text-[12px] font-medium text-danger flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{serverError}</span>
              </p>
            )}

            {(isDuplicate || submitAttempted) && isDuplicate && (
              <p className="text-[12px] font-medium text-danger flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Penilaian untuk karyawan dan periode ini sudah ada.</span>
              </p>
            )}

            <p className="text-[12px] text-on-surface-muted">Hanya karyawan yang berwenang Anda nilai</p>
          </div>

          {/* Bulan & Tahun */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="field-bulan" className="text-[12px] font-medium text-on-surface">
                Bulan <span className="text-danger">*</span>
              </label>
              <select
                id="field-bulan"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              >
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="field-tahun" className="text-[12px] font-medium text-on-surface">
                Tahun <span className="text-danger">*</span>
              </label>
              <select
                id="field-tahun"
                value={year}
                onChange={(e) => {
                  const nextYear = Number(e.target.value);
                  setYear(nextYear);
                  // jaga agar bulan terpilih tidak jatuh ke masa depan
                  if (nextYear === CURRENT_YEAR && monthNumber(month) > CURRENT_MONTH) {
                    setMonth(monthName(CURRENT_MONTH));
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Catatan */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-catatan" className="text-[12px] font-medium text-on-surface">
              Catatan
            </label>
            <textarea
              id="field-catatan"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tambahkan catatan penilaian (opsional)..."
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Info Callout */}
          {matchedTemplate && (
            <div className="rounded-lg bg-info-soft border border-info/30 p-3.5 flex items-start gap-2.5 text-on-info-soft">
              <Info className="w-4.5 h-4.5 text-info shrink-0 mt-0.5" />
              <p className="text-[12px] font-medium leading-4">
                Indikator: {matchedTemplate.name} ({matchedTemplate.itemCount ?? 0} butir, bobot {matchedTemplate.totalWeight ?? 0}%)
              </p>
            </div>
          )}

          {noIndicator && (
            <div role="alert" className="rounded-lg bg-warning-soft border border-warning/30 p-3.5 flex items-start gap-2.5 text-on-warning-soft">
              <AlertCircle className="w-4.5 h-4.5 text-warning shrink-0 mt-0.5" />
              <p className="text-[12px] font-medium leading-4">Belum ada indikator aktif untuk perusahaan, area, departemen, dan jabatan karyawan ini. Aktifkan indikator yang sesuai di menu Indikator KPI.</p>
            </div>
          )}
        </div>
      </form>
    </RightDrawer>
  );
}
