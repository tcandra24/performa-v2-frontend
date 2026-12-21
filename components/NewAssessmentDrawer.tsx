'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, ChevronDown, Info, Search } from 'lucide-react';
import { usePerforma } from '@/context/PerformaContext';
import { RightDrawer } from './RightDrawer';
import { AvatarCircle } from './StatusBadge';

const MONTHS = ['Maret', 'Februari', 'Januari', 'April', 'Mei', 'Juni'];
const YEARS = [2026, 2025];

export function NewAssessmentDrawer() {
  const router = useRouter();
  const {
    newAssessmentOpen,
    closeNewAssessmentDrawer,
    currentUser,
    getAuthorizedEmployeesForUser,
    getTemplateForEmployee,
    assessments,
    createAssessment,
  } = usePerforma();

  const authorizedEmployees = useMemo(
    () => getAuthorizedEmployeesForUser(currentUser?.id || 'user-andi'),
    [getAuthorizedEmployeesForUser, currentUser]
  );

  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [empSearch, setEmpSearch] = useState('');
  const [month, setMonth] = useState('Maret');
  const [year, setYear] = useState(2026);
  const [note, setNote] = useState('');
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const effectiveEmp = useMemo(() => {
    return (
      authorizedEmployees.find((e) => e.id === selectedEmpId) ||
      authorizedEmployees.find((e) => e.id === 'emp-fajar') ||
      authorizedEmployees[0]
    );
  }, [authorizedEmployees, selectedEmpId]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return authorizedEmployees;
    return authorizedEmployees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.departmentName.toLowerCase().includes(q) ||
        e.areaName.toLowerCase().includes(q)
    );
  }, [authorizedEmployees, empSearch]);

  const periodLabel = `${month} ${year}`;
  const isDuplicate = useMemo(() => {
    if (!effectiveEmp) return false;
    return assessments.some(
      (a) => a.employeeId === effectiveEmp.id && a.periodLabel === periodLabel
    );
  }, [assessments, effectiveEmp, periodLabel]);

  const matchedTemplate = useMemo(() => {
    if (!effectiveEmp) return null;
    return getTemplateForEmployee(effectiveEmp);
  }, [effectiveEmp, getTemplateForEmployee]);

  const totalWeight = matchedTemplate
    ? matchedTemplate.items.reduce((acc, item) => acc + item.weight, 0)
    : 100;

  const handleClose = () => {
    setDropdownOpen(false);
    setSubmitAttempted(false);
    setEmpSearch('');
    closeNewAssessmentDrawer();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    if (!effectiveEmp || isDuplicate) return;

    const res = createAssessment({
      employeeId: effectiveEmp.id,
      month,
      year,
      note,
    });
    if (res.ok && res.assessment) {
      setNote('');
      setSubmitAttempted(false);
      setDropdownOpen(false);
      closeNewAssessmentDrawer();
      router.push(`/penilaian/${res.assessment.id}`);
    }
  };

  return (
    <RightDrawer
      open={newAssessmentOpen}
      onClose={handleClose}
      title="Penilaian Baru"
      description="Pilih karyawan dan periode. Indikator dipilih otomatis sesuai jabatan."
      footer={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            form="new-assessment-form"
            disabled={isDuplicate}
            className={`px-4 py-2 rounded-lg text-[14px] font-medium transition-colors ${
              isDuplicate
                ? 'bg-surface-muted text-on-surface-muted cursor-not-allowed'
                : 'bg-primary hover:bg-primary-hover text-on-primary'
            }`}
          >
            Buat &amp; Isi Nilai
          </button>
        </>
      }
    >
      <form id="new-assessment-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.4px] text-on-surface-muted">
            DATA KARYAWAN &amp; PERIODE
          </p>

          {/* Searchable Karyawan Select */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-on-surface">
              Karyawan <span className="text-danger">*</span>
            </label>

            <div
              className={`rounded-lg border bg-surface transition-colors ${
                isDuplicate ? 'border-danger' : 'border-border focus-within:border-primary'
              }`}
            >
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left"
              >
                {effectiveEmp ? (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarCircle initials={effectiveEmp.initials} tone={effectiveEmp.avatarTone} size="sm" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-[14px] font-semibold text-on-surface truncate">
                        {effectiveEmp.name}
                      </span>
                      <span className="text-[12px] text-on-surface-muted truncate">
                        {effectiveEmp.positionName} • {effectiveEmp.departmentName} • {effectiveEmp.areaName}
                      </span>
                    </div>
                  </div>
                ) : (
                  <span className="text-[14px] text-on-surface-muted">Pilih karyawan...</span>
                )}
                <ChevronDown
                  className={`w-4 h-4 text-on-surface-muted shrink-0 transition-transform ${
                    dropdownOpen ? 'rotate-180' : ''
                  }`}
                />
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
                    const alreadyExists = assessments.some(
                      (a) => a.employeeId === emp.id && a.periodLabel === periodLabel
                    );
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => {
                          setSelectedEmpId(emp.id);
                          setDropdownOpen(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded flex items-center justify-between gap-2 text-left transition-colors ${
                          active ? 'bg-primary-soft' : 'hover:bg-surface'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AvatarCircle
                            initials={emp.initials}
                            tone={active ? 'primary' : emp.avatarTone}
                            size="sm"
                          />
                          <div className="flex flex-col min-w-0">
                            <span
                              className={`text-[12px] font-medium truncate ${
                                active ? 'text-on-primary-soft' : 'text-on-surface'
                              }`}
                            >
                              {emp.name}
                            </span>
                            <span className="text-[11px] text-on-surface-muted truncate">
                              {emp.positionName} • {emp.departmentName} • {emp.areaName}
                            </span>
                          </div>
                        </div>
                        {alreadyExists && (
                          <span className="text-[11px] text-on-surface-muted shrink-0">Sudah ada</span>
                        )}
                      </button>
                    );
                  })}
                  {filteredEmployees.length === 0 && (
                    <p className="text-[12px] text-on-surface-muted px-2 py-3 text-center">
                      Tidak ada karyawan yang cocok.
                    </p>
                  )}
                </div>
              )}
            </div>

            {(isDuplicate || submitAttempted) && isDuplicate && (
              <p className="text-[12px] font-medium text-danger flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Penilaian untuk karyawan dan periode ini sudah ada.</span>
              </p>
            )}

            <p className="text-[12px] text-on-surface-muted">
              Hanya karyawan yang berwenang Anda nilai
            </p>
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
                {MONTHS.map((m) => (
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
                onChange={(e) => setYear(Number(e.target.value))}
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
              <Info className="w-[18px] h-[18px] text-info shrink-0 mt-0.5" />
              <p className="text-[12px] font-medium leading-4">
                Indikator: {matchedTemplate.name} ({matchedTemplate.items.length} butir, bobot {totalWeight}%)
              </p>
            </div>
          )}
        </div>
      </form>
    </RightDrawer>
  );
}
