"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ApproveAssessmentDrawer, RejectAssessmentDrawer } from "@/components/ApprovalActionDrawers";
import { AvatarCircle, ScorePill, StatusBadge } from "@/components/StatusBadge";
import { usePerforma } from "@/context/PerformaContext";
import { NO_ASSESSMENTS, useAssessmentActions, useAssessments, usePendingApprovals } from "@/hooks/use-assessments";
import type { Assessment } from "@/lib/types";

export default function PersetujuanPage() {
  const router = useRouter();
  const { currentUser } = usePerforma();
  const { approveAssessment, rejectAssessment } = useAssessmentActions();

  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [approveTarget, setApproveTarget] = useState<Assessment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Assessment | null>(null);

  // antrean: server menentukan penilaian yang sedang menunggu giliran pengguna ini
  const pendingQ = usePendingApprovals();
  const pendingList = pendingQ.data ?? NO_ASSESSMENTS;

  // riwayat: dimuat saat tab dibuka; difilter ke penilaian yang pernah Anda putuskan
  const historyQ = useAssessments({}, { enabled: tab === "history" });
  const historyList = useMemo(() => {
    if (!currentUser) return [];
    return (historyQ.data ?? NO_ASSESSMENTS).filter((a) => a.actedApproverIds?.includes(currentUser.id));
  }, [historyQ.data, currentUser]);

  return (
    <AppShell breadcrumbs={[{ label: "Performa", href: "/" }, { label: "Persetujuan" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {(pendingQ.isPending || (tab === "history" && historyQ.isPending)) && (
          <p role="status" className="text-[13px] text-on-surface-muted">
            Memuat data persetujuan...
          </p>
        )}
        {(pendingQ.isError || (tab === "history" && historyQ.isError)) && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {pendingQ.error?.message ?? historyQ.error?.message}
          </div>
        )}

        {/* Page Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">Persetujuan</h1>
            <p className="text-[13px] sm:text-[14px] leading-5 text-on-surface-muted">
              Penilaian yang menunggu giliran Anda ({currentUser?.name} — {currentUser?.roleLabel})
            </p>
          </div>
        </header>

        {/* Tabs */}
        <div role="tablist" aria-label="Filter antrean persetujuan" className="border-b border-border flex items-center gap-6 overflow-x-auto whitespace-nowrap">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pending"}
            onClick={() => setTab("pending")}
            className={`pb-3 border-b-2 text-[14px] flex items-center gap-2 transition-colors ${tab === "pending" ? "border-primary text-primary font-semibold" : "border-transparent text-on-surface-muted hover:text-on-surface font-medium"}`}
          >
            <span>Menunggu saya ({pendingList.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "history"}
            onClick={() => setTab("history")}
            className={`pb-3 border-b-2 text-[14px] flex items-center gap-2 transition-colors ${tab === "history" ? "border-primary text-primary font-semibold" : "border-transparent text-on-surface-muted hover:text-on-surface font-medium"}`}
          >
            <span>Riwayat ({historyList.length})</span>
          </button>
        </div>

        {/* Pending Queue */}
        {tab === "pending" && (
          <>
            {pendingList.length > 0 ? (
              <section aria-label="Daftar penilaian menunggu persetujuan" className="flex flex-col gap-4">
                {pendingList.map((asmt) => {
                  const emp = asmt.employee;
                  if (!emp) return null;
                  const maxLevel = asmt.approvalFlow.length || 3;
                  return (
                    <article key={asmt.id} className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
                      <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
                        <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="lg" />
                        <div className="flex flex-col gap-2 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                            <h2 className="text-[16px] font-semibold text-on-surface">{emp.name}</h2>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-subtle border border-border text-[12px] font-medium text-on-surface-subtle">
                              <Calendar className="w-3.5 h-3.5" />
                              <span>{asmt.periodLabel}</span>
                            </span>
                            <ScorePill score={asmt.totalScore} prefix="Skor" />
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[12px] font-medium">
                              Level {asmt.currentLevel || 1} dari {maxLevel}
                            </span>
                          </div>
                          <p className="text-[13px] sm:text-[14px] text-on-surface-muted">
                            {emp.positionName} • {emp.departmentName} • {emp.areaName}
                          </p>
                          <p className="text-[12px] text-on-surface-muted">
                            Diajukan oleh {asmt.evaluatorName} • {asmt.submittedRelative || asmt.updatedAt}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border">
                        <button
                          type="button"
                          onClick={() => router.push(`/assessment/${asmt.id}`)}
                          className="px-3 sm:px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[13px] sm:text-[14px] font-medium transition-colors"
                        >
                          Tinjau
                        </button>
                        <button type="button" onClick={() => setRejectTarget(asmt)} className="px-3 sm:px-4 py-2 rounded-lg bg-surface border border-danger text-danger hover:bg-danger-soft text-[13px] sm:text-[14px] font-medium transition-colors">
                          Tolak
                        </button>
                        <button type="button" onClick={() => setApproveTarget(asmt)} className="px-3 sm:px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[13px] sm:text-[14px] font-medium transition-colors">
                          Setujui
                        </button>
                      </div>
                    </article>
                  );
                })}
              </section>
            ) : (
              /* Empty State matching Performa___Persetujuan__Kosong_.html */
              <section aria-label="Antrean persetujuan kosong" className="bg-surface border border-border rounded-xl p-6 sm:p-12 card-shadow flex flex-col items-center justify-center text-center gap-5 min-h-[320px] sm:min-h-[420px]">
                <svg width="160" height="120" viewBox="0 0 160 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <rect x="24" y="18" width="112" height="84" rx="12" fill="var(--color-primary-soft)" stroke="var(--color-border-strong)" strokeWidth="1.5" />
                  <rect x="38" y="34" width="60" height="8" rx="4" fill="var(--color-border-strong)" />
                  <rect x="38" y="50" width="84" height="8" rx="4" fill="var(--color-border)" />
                  <rect x="38" y="66" width="48" height="8" rx="4" fill="var(--color-border)" />
                  <circle cx="122" cy="84" r="22" fill="var(--color-surface)" stroke="var(--color-accent)" strokeWidth="2" />
                  <path d="M113 84L119 90L131 78" stroke="var(--color-primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <div className="flex flex-col gap-1.5 max-w-md">
                  <h2 className="text-[16px] font-semibold text-on-surface">Tidak ada penilaian yang menunggu Anda</h2>
                  <p className="text-[14px] leading-5 text-on-surface-muted text-pretty">Semua penilaian KPI yang menjadi giliran Anda telah selesai ditinjau. Anda dapat melihat daftar keputusan sebelumnya di tab Riwayat.</p>
                </div>
              </section>
            )}
          </>
        )}

        {/* History Tab */}
        {tab === "history" && (
          <section aria-label="Riwayat keputusan" className="flex flex-col gap-4">
            {historyList.length > 0 ? (
              historyList.map((asmt) => {
                const emp = asmt.employee;
                if (!emp) return null;
                const myStep = asmt.approvalFlow.find((s) => s.approverId === currentUser?.id);
                return (
                  <article key={asmt.id} className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
                    <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
                      <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="lg" />
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                          <h2 className="text-[16px] font-semibold text-on-surface">{emp.name}</h2>
                          <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle border border-border text-[12px] font-medium text-on-surface-subtle">{asmt.periodLabel}</span>
                          <ScorePill score={asmt.totalScore} prefix="Skor" />
                          <StatusBadge status={asmt.status} />
                        </div>
                        <p className="text-[13px] sm:text-[14px] text-on-surface-muted">
                          {emp.positionName} • {emp.departmentName} • {emp.areaName}
                        </p>
                        <p className="text-[12px] text-on-surface-muted">
                          {myStep && (myStep.status === "disetujui" || myStep.status === "ditolak") ? (
                            <>
                              Keputusan Anda (Level {myStep.level}): <span className="font-semibold text-on-surface">{myStep.status === "disetujui" ? "Disetujui" : "Ditolak"}</span>
                              {myStep.timestamp ? ` pada ${myStep.timestamp}` : ""}
                              {myStep.note ? ` — "${myStep.note}"` : ""}
                            </>
                          ) : (
                            "Anda pernah memutuskan pada revisi sebelumnya. Buka detail untuk melihat riwayatnya."
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => router.push(`/assessment/${asmt.id}`)}
                      className="w-full md:w-auto px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors"
                    >
                      Lihat Detail
                    </button>
                  </article>
                );
              })
            ) : (
              <div className="bg-surface border border-border rounded-xl p-10 text-center text-[14px] text-on-surface-muted">Belum ada riwayat keputusan persetujuan untuk akun ini.</div>
            )}
          </section>
        )}
      </main>

      {/* Drawers */}
      <ApproveAssessmentDrawer
        assessment={approveTarget}
        employee={approveTarget?.employee}
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        onConfirm={async (note) => {
          if (!approveTarget) return;
          const res = await approveAssessment(approveTarget.id, note);
          if (res.ok) setApproveTarget(null); // gagal: toast tampil, drawer tetap terbuka
        }}
      />

      <RejectAssessmentDrawer
        assessment={rejectTarget}
        employee={rejectTarget?.employee}
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={async (reason) => {
          if (!rejectTarget) return;
          const res = await rejectAssessment(rejectTarget.id, reason);
          if (res.ok) setRejectTarget(null);
        }}
      />
    </AppShell>
  );
}
