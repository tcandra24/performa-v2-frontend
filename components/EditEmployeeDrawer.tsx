"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { RightDrawer } from "@/components/RightDrawer";
import type { ActionResult, EmployeeProfileInput } from "@/hooks/use-org";
import { EmploymentTypeSelect } from "@/components/EmploymentTypeSelect";
import type { Employee, EmploymentType } from "@/lib/types";

interface EditEmployeeDrawerProps {
  employee: Employee | null;
  onClose: () => void;
  onSave: (employeeId: string, data: EmployeeProfileInput) => Promise<ActionResult>;
  onNavigatePlacements?: () => void;
}

function EditEmployeeDrawerInner({ employee, onClose, onSave, onNavigatePlacements }: { employee: Employee; onClose: () => void; onSave: (employeeId: string, data: EmployeeProfileInput) => Promise<ActionResult>; onNavigatePlacements?: () => void }) {
  const [name, setName] = useState(employee.name);
  const [nik, setNik] = useState(employee.nik);
  const [email, setEmail] = useState(employee.email);
  const [employmentType, setEmploymentType] = useState<EmploymentType>(employee.employmentType ?? "regular");
  const [active, setActive] = useState(employee.active);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setErrorMsg("");
    const res = await onSave(employee.id, { name: name.trim(), nik, email, employmentType, active });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Gagal menyimpan karyawan."); // mis. NIK/email sudah dipakai
      return;
    }
    onClose();
  };

  return (
    <RightDrawer
      open={true}
      onClose={onClose}
      title="Ubah Karyawan"
      description="Perbarui nama, NIK, email, atau status aktif karyawan."
      widthClass="w-[480px]"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
            Batal
          </button>
          <button type="submit" form="edit-employee-form" disabled={!name.trim() || saving} className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors disabled:opacity-50">
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      <form id="edit-employee-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        {errorMsg && (
          <div role="alert" className="rounded bg-danger-soft border border-danger/30 px-4 py-3 text-[12px] font-medium text-on-danger-soft">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-emp-name" className="text-[12px] font-medium text-on-surface">
            Nama lengkap
          </label>
          <input
            id="edit-emp-name"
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
            <label htmlFor="edit-emp-nik" className="text-[12px] font-medium text-on-surface">
              NIK
            </label>
            <input
              id="edit-emp-nik"
              type="text"
              maxLength={50}
              value={nik}
              onChange={(e) => setNik(e.target.value)}
              placeholder="EMP-2026-007"
              className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-emp-email" className="text-[12px] font-medium text-on-surface">
              Email
            </label>
            <input
              id="edit-emp-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@perusahaan.co.id"
              className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <EmploymentTypeSelect id="edit-emp-type" value={employmentType} onChange={setEmploymentType} />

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

        <div className="rounded bg-info-soft border border-info/20 p-4 flex flex-col gap-2.5 text-on-info-soft">
          <div className="flex items-start gap-2.5">
            <Info className="w-4.5 h-4.5 text-info shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-[12px] leading-4">Perubahan jabatan atau area dilakukan lewat Penempatan.</p>
          </div>
          <div className="pl-6">
            {onNavigatePlacements ? (
              <button
                type="button"
                onClick={() => {
                  onNavigatePlacements();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary hover:text-primary-hover"
              >
                <span>Buka riwayat penempatan</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <Link href={`/master/employees/${employee.id}?tab=riwayat`} onClick={onClose} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary hover:text-primary-hover">
                <span>Buka riwayat penempatan</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </form>
    </RightDrawer>
  );
}

export function EditEmployeeDrawer({ employee, onClose, onSave, onNavigatePlacements }: EditEmployeeDrawerProps) {
  if (!employee) return null;
  return <EditEmployeeDrawerInner key={employee.id} employee={employee} onClose={onClose} onSave={onSave} onNavigatePlacements={onNavigatePlacements} />;
}
