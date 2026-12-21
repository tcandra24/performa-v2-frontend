'use client';

import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { Assessment, Employee } from '@/lib/types';
import { formatIndoNumber } from '@/lib/kpi-calc';
import { RightDrawer } from './RightDrawer';
import { AvatarCircle } from './StatusBadge';

export function ApproveAssessmentDrawer({
  assessment,
  employee,
  open,
  onClose,
  onConfirm,
}: {
  assessment: Assessment | null;
  employee: Employee | undefined;
  open: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState('');

  if (!assessment || !employee) return null;

  const maxLevel = assessment.approvalFlow.length || 3;
  const currentLevel = assessment.currentLevel || 1;
  const isFinal = currentLevel >= maxLevel;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(note);
    setNote('');
  };

  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      title="Setujui Penilaian"
      description={
        isFinal
          ? 'Persetujuan akhir akan mengesahkan penilaian KPI ini.'
          : 'Penilaian akan diteruskan ke approver level berikutnya.'
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            form="approve-form"
            className="px-4 py-2 rounded-lg bg-success hover:bg-success/90 text-on-primary text-[14px] font-medium transition-colors"
          >
            Setujui
          </button>
        </>
      }
    >
      <form id="approve-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="rounded-xl bg-surface-subtle border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <AvatarCircle initials={employee.initials} tone={employee.avatarTone} size="lg" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[14px] font-semibold text-on-surface truncate">{employee.name}</span>
              <span className="text-[12px] text-on-surface-muted">
                {employee.positionName} • {employee.departmentName} • {employee.areaName}
              </span>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[12px] font-medium text-on-surface-subtle">
                  {assessment.periodLabel}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[12px] font-medium">
                  Level {currentLevel} dari {maxLevel}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-row sm:flex-col items-baseline sm:items-end justify-between sm:justify-start shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border">
            <span className="text-[12px] text-on-surface-muted">Total nilai</span>
            <span className="text-[20px] font-semibold text-on-surface tabular-nums">
              {formatIndoNumber(assessment.totalScore, 1)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="approve-note" className="text-[12px] font-medium text-on-surface">
            Catatan <span className="font-normal text-on-surface-muted">(opsional)</span>
          </label>
          <textarea
            id="approve-note"
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tambahkan catatan persetujuan jika diperlukan..."
            className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <p className="text-[12px] text-on-surface-muted">
            Catatan ini akan terlihat pada riwayat alur persetujuan.
          </p>
        </div>
      </form>
    </RightDrawer>
  );
}

export function RejectAssessmentDrawer({
  assessment,
  employee,
  open,
  onClose,
  onConfirm,
}: {
  assessment: Assessment | null;
  employee: Employee | undefined;
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState(false);

  if (!assessment || !employee) return null;

  const maxLevel = assessment.approvalFlow.length || 3;
  const currentLevel = assessment.currentLevel || 1;

  const handleClose = () => {
    setError(false);
    setReason('');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError(true);
      return;
    }
    onConfirm(reason.trim());
    setReason('');
    setError(false);
  };

  return (
    <RightDrawer
      open={open}
      onClose={handleClose}
      title="Tolak Penilaian"
      description="Berikan alasan yang jelas agar penilai dapat melakukan revisi."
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
            form="reject-form"
            className="px-4 py-2 rounded-lg bg-danger hover:bg-danger/90 text-on-danger text-[14px] font-medium transition-colors"
          >
            Tolak
          </button>
        </>
      }
    >
      <form id="reject-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="rounded-xl bg-surface-subtle border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <AvatarCircle initials={employee.initials} tone={employee.avatarTone} size="lg" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[14px] font-semibold text-on-surface truncate">{employee.name}</span>
              <span className="text-[12px] text-on-surface-muted">
                {employee.positionName} • {employee.departmentName} • {employee.areaName}
              </span>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[12px] font-medium text-on-surface-subtle">
                  {assessment.periodLabel}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[12px] font-medium">
                  Level {currentLevel} dari {maxLevel}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-row sm:flex-col items-baseline sm:items-end justify-between sm:justify-start shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border">
            <span className="text-[12px] text-on-surface-muted">Total nilai</span>
            <span className="text-[20px] font-semibold text-on-surface tabular-nums">
              {formatIndoNumber(assessment.totalScore, 1)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="reject-reason" className="text-[12px] font-medium text-on-surface">
            Alasan penolakan <span className="text-danger">*</span>
          </label>
          <textarea
            id="reject-reason"
            rows={4}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (e.target.value.trim()) setError(false);
            }}
            aria-invalid={error}
            placeholder="Tuliskan bagian yang perlu diperbaiki..."
            className={`w-full px-3 py-2 rounded-lg border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${
              error
                ? 'border-danger focus:border-danger focus:ring-danger/20'
                : 'border-border focus:border-primary focus:ring-primary/20'
            }`}
          />
          {error && (
            <p className="text-[12px] font-medium text-danger flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Catatan wajib diisi</span>
            </p>
          )}
          <p className="text-[12px] text-on-surface-muted">
            Penilai akan menerima catatan ini untuk merevisi
          </p>
        </div>
      </form>
    </RightDrawer>
  );
}
