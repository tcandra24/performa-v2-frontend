'use client';

import React from 'react';
import type { AssessmentStatus } from '@/lib/types';
import { formatIndoNumber, getScoreColorClass } from '@/lib/kpi-calc';

export function StatusBadge({ status }: { status: AssessmentStatus }) {
  if (status === 'disetujui') {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft whitespace-nowrap shrink-0"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
        <span className="text-[12px] font-medium leading-4">Disetujui</span>
      </span>
    );
  }
  if (status === 'menunggu') {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-warning-soft text-on-warning-soft whitespace-nowrap shrink-0"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-warning" aria-hidden="true" />
        <span className="text-[12px] font-medium leading-4">Menunggu</span>
      </span>
    );
  }
  if (status === 'ditolak') {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-danger-soft text-on-danger-soft whitespace-nowrap shrink-0"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-danger" aria-hidden="true" />
        <span className="text-[12px] font-medium leading-4">Ditolak</span>
      </span>
    );
  }
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle whitespace-nowrap shrink-0"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-on-surface-muted" aria-hidden="true" />
      <span className="text-[12px] font-medium leading-4">Draft</span>
    </span>
  );
}

export function ScorePill({ score, prefix }: { score: number; prefix?: string }) {
  const colorClass = getScoreColorClass(score);
  return (
    <span
      className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[12px] font-medium leading-4 tabular-nums whitespace-nowrap shrink-0 ${colorClass}`}
    >
      {prefix ? `${prefix} ${formatIndoNumber(score, 1)}` : formatIndoNumber(score, 1)}
    </span>
  );
}

export function AvatarCircle({
  initials,
  tone = 'primary',
  size = 'md',
}: {
  initials: string;
  tone?: 'primary' | 'info' | 'success' | 'warning' | 'danger' | 'muted';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const toneMap: Record<string, string> = {
    primary: 'bg-primary-soft text-on-primary-soft',
    info: 'bg-info-soft text-on-info-soft',
    success: 'bg-success-soft text-on-success-soft',
    warning: 'bg-warning-soft text-on-warning-soft',
    danger: 'bg-danger-soft text-on-danger-soft',
    muted: 'bg-surface-muted text-on-surface-subtle',
  };
  const sizeMap: Record<string, string> = {
    sm: 'w-7 h-7 text-[11px]',
    md: 'w-8 h-8 text-[12px]',
    lg: 'w-10 h-10 text-[13px]',
    xl: 'w-14 h-14 text-[16px] font-semibold',
  };

  return (
    <span
      className={`rounded-full flex items-center justify-center shrink-0 font-medium ${toneMap[tone]} ${sizeMap[size]}`}
    >
      {initials}
    </span>
  );
}
