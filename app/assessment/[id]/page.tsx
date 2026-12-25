"use client";

import { Can } from "@/components/Can";
import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, BadgeCheck, Calendar, CheckCircle2, ChevronDown, Download, History, Pencil, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ApproveAssessmentDrawer, RejectAssessmentDrawer } from "@/components/ApprovalActionDrawers";
import { AvatarCircle, StatusBadge } from "@/components/StatusBadge";
import { usePerforma } from "@/context/PerformaContext";
import { assessmentPdfUrl, useApprovalPreview, useAssessment, useAssessmentActions } from "@/hooks/use-assessments";
import { formatIndoNumber, getScoreColorClass } from "@/lib/kpi-calc";
import { previewIndicator, previewTotal } from "@/lib/score-preview";
import type { Assessment, AssessmentIndicatorScore, Employee } from "@/lib/types";

function AssessmentDetailPageContent() {
  const params = useParams<{ id: string }>();
  const { data: assessment, isPending, error, notFound } = useAssessment(params.id);
  const employee = assessment?.employee;
  // mode revisi disimpan di sini agar tidak hilang saat data dimuat ulang setelah simpan
  const [revising, setRevising] = useState(false);

  if (isPending) {
    return (
      <AppShell breadcrumbs={[{ label: "Penilaian", href: "/assessment" }, { label: "Memuat..." }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full">
          <div role="status" className="h-40 rounded-xl bg-surface border border-border animate-pulse" />
        </main>
      </AppShell>
    );
  }

  if (error && !notFound) {
    return (
      <AppShell breadcrumbs={[{ label: "Penilaian", href: "/assessment" }, { label: "Gagal memuat" }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full">
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat penilaian: {error.message}
          </div>
        </main>
      </AppShell>
    );
  }

  if (!assessment || !employee) {
    return (
      <AppShell breadcrumbs={[{ label: "Penilaian", href: "/assessment" }, { label: "Tidak ditemukan" }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full">
          <div className="bg-surface border border-border rounded-xl p-6 sm:p-10 text-center flex flex-col items-center gap-3">
            <h1 className="text-4.5 font-semibold text-on-surface">Penilaian tidak ditemukan</h1>
            <p className="text-[14px] text-on-surface-muted">Data penilaian mungkin telah dihapus atau ID tidak valid.</p>
            <Link href="/assessment" className="mt-2 px-4 py-2 rounded-lg bg-primary text-on-primary text-[14px] font-medium">
              Kembali ke Daftar Penilaian
            </Link>
          </div>
        </main>
      </AppShell>
    );
  }

  return <AssessmentDetailView key={`${assessment.id}-${assessment.status}-${assessment.revision}-${assessment.updatedAt}-${assessment.totalScore}`} assessment={assessment} employee={employee} revising={revising} onRevisingChange={setRevising} />;
}

function AssessmentDetailView({ assessment, employee, revising, onRevisingChange }: { assessment: Assessment; employee: Employee; revising: boolean; onRevisingChange: (v: boolean) => void }) {
  const router = useRouter();
  const { currentUser, showToast, can } = usePerforma();
  const { saveAssessment, submitAssessment, deleteAssessment, approveAssessment, rejectAssessment } = useAssessmentActions();

  const [draftIndicators, setDraftIndicators] = useState<AssessmentIndicatorScore[]>(() => assessment.indicators);
  const [evaluatorNote, setEvaluatorNote] = useState(() => assessment.evaluatorNote);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const [savingSubmit, setSavingSubmit] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // Backend tidak punya langkah "revisi": penilaian yang ditolak langsung bisa diedit lalu diajukan ulang.
  const isDraft = can("kpi.assess") && (assessment.status === "draft" || (assessment.status === "ditolak" && revising));
  const isWaiting = assessment.status === "menunggu";
  const isApproved = assessment.status === "disetujui";
  const isRejected = assessment.status === "ditolak" && !revising;

  // jalur persetujuan: dari data server; untuk draft baru, pratinjau dari pengaturan approver
  const previewFlowQ = useApprovalPreview(employee.companyId, employee.areaId, isDraft && assessment.approvalFlow.length === 0);
  const flowSteps = assessment.approvalFlow.length > 0 ? assessment.approvalFlow : (previewFlowQ.data ?? []);

  const activeIndicators = isDraft ? draftIndicators : assessment.indicators;
  const filledCount = activeIndicators.filter((i) => i.realization !== null).length;
  const allFilled = filledCount === activeIndicators.length && activeIndicators.length > 0;
  const liveTotalScore = isDraft ? previewTotal(activeIndicators) : assessment.totalScore;
  const progressPct = Math.min(100, Math.round((liveTotalScore / 4) * 100));

  // giliran & hak menyetujui diputuskan server (assessment.canApprove)
  const canCurrentUserApprove = isWaiting && currentUser && assessment.canApprove === true;

  const handleRealizationChange = (indicatorId: string, val: number | "Ya" | "Tidak" | null) => {
    setDraftIndicators((prev) => prev.map((item) => (item.indicatorId === indicatorId ? previewIndicator(item, val) : item)));
  };

  const progressBarColor = isApproved ? "bg-success" : isRejected ? "bg-danger" : "bg-primary";

  return (
    <AppShell breadcrumbs={[{ label: "Penilaian", href: isWaiting ? "/approval" : "/assessment" }, { label: `${employee.name} - ${assessment.periodLabel}` }]}>
      <main className={`flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full ${canCurrentUserApprove ? "pb-28" : ""}`}>
        {/* Status Banner for Approved */}
        {isApproved && (
          <div role="status" className="rounded-xl bg-success-soft border border-success/30 px-4 sm:px-5 py-3.5 flex items-center gap-3 text-on-success-soft">
            <BadgeCheck className="w-5 h-5 text-success shrink-0" />
            <span className="text-[13px] sm:text-[14px] font-semibold">Penilaian disetujui pada {assessment.approvedAt || assessment.updatedAt}</span>
          </div>
        )}

        {/* Status Banner for Rejected */}
        {isRejected && (
          <div role="alert" className="rounded-xl bg-danger-soft border border-danger/30 px-4 sm:px-5 py-3.5 flex items-start gap-3 text-on-danger-soft">
            <XCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[13px] sm:text-[14px] font-semibold">Penilaian ditolak oleh {assessment.rejectedBy || "Approver"}</span>
              <span className="text-[13px] sm:text-[14px]">Catatan: &ldquo;{assessment.rejectionNote || "Perlu perbaikan data KPI."}&rdquo;</span>
            </div>
          </div>
        )}

        {/* Top Summary Card */}
        <section aria-label="Ringkasan penilaian" className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
            <AvatarCircle initials={employee.initials} tone={employee.avatarTone} size="xl" />
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <h1 className="text-[20px] sm:text-[24px] leading-7 sm:leading-8 font-semibold tracking-[-0.3px] text-on-surface">{employee.name}</h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-subtle border border-border text-[12px] font-medium text-on-surface-subtle">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{assessment.periodLabel}</span>
                </span>
                <StatusBadge status={assessment.status} />
              </div>
              <p className="text-[13px] sm:text-[14px] text-on-surface-muted">
                {employee.positionName} • {employee.departmentName} • {employee.areaName}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-4 sm:gap-8 pt-3 lg:pt-0 border-t lg:border-t-0 border-border">
            <div className="flex flex-col gap-1.5 min-w-37.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[12px] text-on-surface-muted">Total nilai</span>
                <span className="text-[24px] sm:text-[28px] leading-8 sm:leading-9 font-bold tracking-[-0.5px] text-on-surface tabular-nums">{formatIndoNumber(liveTotalScore, 1)}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                <div style={{ width: `${progressPct}%` }} className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`} />
              </div>
            </div>

            {/* Draft Actions */}
            {isDraft && (
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button type="button" onClick={() => setConfirmDeleteOpen(true)} className="px-3 py-2 rounded-lg text-danger hover:bg-danger-soft text-[14px] font-medium transition-colors">
                  Hapus draft
                </button>
                <button
                  type="button"
                  disabled={savingDraft || savingSubmit}
                  onClick={async () => {
                    setSavingDraft(true);
                    await saveAssessment(assessment.id, draftIndicators, evaluatorNote);
                    setSavingDraft(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {savingDraft ? "Menyimpan..." : "Simpan"}
                </button>
                <div className="relative flex flex-col items-start sm:items-center">
                  <button
                    type="button"
                    disabled={!allFilled || savingSubmit || savingDraft}
                    title={!allFilled ? "Lengkapi semua indikator" : "Ajukan untuk persetujuan"}
                    onClick={async () => {
                      setSavingSubmit(true);
                      const res = await submitAssessment(assessment.id, draftIndicators, evaluatorNote);
                      if (res.ok) onRevisingChange(false);
                      setSavingSubmit(false);
                    }}
                    className={`px-4 py-2 rounded-lg text-[14px] font-medium transition-colors ${allFilled ? "bg-primary hover:bg-primary-hover text-on-primary disabled:opacity-60 disabled:cursor-not-allowed" : "bg-surface-muted text-on-surface-muted cursor-not-allowed"}`}
                  >
                    {savingSubmit ? "Mengajukan..." : "Ajukan"}
                  </button>
                </div>
              </div>
            )}

            {/* Approved Action: Unduh PDF */}
            {isApproved && (
              <button
                type="button"
                onClick={() => {
                  window.open(assessmentPdfUrl(assessment.id), "_blank"); // PDF dibuat server
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors"
              >
                <Download className="w-4.5 h-4.5" />
                <span>Unduh PDF</span>
              </button>
            )}

            {/* Rejected Action: Revisi & Ajukan Ulang */}
            {isRejected && (
              <Can permission="kpi.assess">
                <button
                  type="button"
                  onClick={() => {
                    onRevisingChange(true);
                    showToast("Mode revisi aktif. Perbarui nilai KPI lalu ajukan ulang.", "info");
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors"
                >
                  <Pencil className="w-4.5 h-4.5" />
                  <span>Revisi &amp; Ajukan Ulang</span>
                </button>
              </Can>
            )}
          </div>
        </section>

        {/* Main Grid: 9 Cols Table + 3 Cols Right Sidebar Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left 9 Cols */}
          <div className="lg:col-span-9 flex flex-col gap-5 sm:gap-6">
            <section className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
              <header className="px-4 sm:px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-[16px] font-semibold text-on-surface">{isDraft ? "Isi Nilai" : "Rincian Nilai KPI"}</h2>
                  <p className="text-[12px] text-on-surface-muted">
                    {isDraft
                      ? "Masukkan realisasi pencapaian untuk setiap indikator KPI di bawah ini."
                      : isApproved
                        ? "Nilai final yang telah disetujui oleh seluruh level approver."
                        : isRejected
                          ? 'Klik "Revisi & Ajukan Ulang" untuk memperbarui realisasi indikator yang ditolak.'
                          : "Penilaian telah diajukan dan bersifat baca-saja selama proses persetujuan."}
                  </p>
                </div>
                <div className="flex gap-2">
                  {!allFilled && (
                    <div role="tooltip" className="px-2.5 py-1 rounded-full bg-on-surface text-surface text-[12px] whitespace-nowrap shadow-md">
                      Lengkapi semua indikator
                    </div>
                  )}
                  {isRejected ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-danger-soft text-on-danger-soft text-[12px] font-medium">Perlu revisi</span>
                  ) : (
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium tabular-nums ${isApproved || allFilled ? "bg-success-soft text-on-success-soft" : "bg-primary-soft text-on-primary-soft"}`}>
                      {filledCount} dari {activeIndicators.length} indikator terisi
                    </span>
                  )}
                </div>
              </header>

              {/* Mobile Stacked Indicator Cards (<md) */}
              <div className="md:hidden divide-y divide-border">
                {activeIndicators.map((ind, idx) => {
                  const isEmptyYesNo = isDraft && ind.unitType === "yes_no" && ind.realization === null;
                  const cardBg = isRejected && ind.flagged ? "bg-danger-soft/30" : isEmptyYesNo ? "bg-primary-soft/25" : "";
                  return (
                    <div key={`m-${ind.indicatorId}`} className={`p-4 flex flex-col gap-3 ${cardBg}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-muted">
                            Butir {idx + 1} • {ind.unitName}
                          </span>
                          <span className="text-[14px] font-semibold text-on-surface">{ind.name}</span>
                          <span className="text-[12px] text-on-surface-muted">{ind.description}</span>
                        </div>
                        {ind.score !== null && <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-[12px] font-medium tabular-nums shrink-0 ${getScoreColorClass(ind.score)}`}>{ind.score}</span>}
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-subtle border border-border px-3 py-2 text-[12px]">
                        <div className="flex flex-col">
                          <span className="text-on-surface-muted text-[11px]">Target</span>
                          <span className="font-medium text-on-surface tabular-nums">{ind.target}</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-on-surface-muted text-[11px]">Bobot</span>
                          <span className="font-medium text-on-surface tabular-nums">{ind.weight}%</span>
                        </div>
                        <div className="flex flex-col text-right">
                          <span className="text-on-surface-muted text-[11px]">Nilai</span>
                          <span className="font-semibold text-on-surface tabular-nums">{formatIndoNumber(ind.weightedValue, 1)}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px] font-medium text-on-surface-subtle">Realisasi {ind.achievementPct !== null ? `(${ind.achievementPct}%)` : ""}</span>
                        {isDraft ? (
                          ind.unitType === "yes_no" ? (
                            <div role="group" aria-label={`Realisasi ${ind.name}`} className={`inline-flex rounded-lg bg-surface p-0.5 ${ind.realization === null ? "border-2 border-primary ring-2 ring-primary/20" : "border border-border"}`}>
                              <button
                                type="button"
                                onClick={() => handleRealizationChange(ind.indicatorId, "Ya")}
                                className={`px-3 py-1 rounded text-[12px] font-medium transition-colors ${ind.realization === "Ya" ? "bg-primary text-on-primary" : "text-on-surface-subtle hover:bg-surface-subtle"}`}
                              >
                                Ya
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRealizationChange(ind.indicatorId, "Tidak")}
                                className={`px-3 py-1 rounded text-[12px] font-medium transition-colors ${ind.realization === "Tidak" ? "bg-primary text-on-primary" : "text-on-surface-subtle hover:bg-surface-subtle"}`}
                              >
                                Tidak
                              </button>
                            </div>
                          ) : (
                            <input
                              type="number"
                              value={ind.realization === null ? "" : ind.realization}
                              onChange={(e) => {
                                const raw = e.target.value;
                                handleRealizationChange(ind.indicatorId, raw === "" ? null : Number(raw));
                              }}
                              placeholder="0"
                              aria-label={`Realisasi ${ind.name}`}
                              className="w-28 px-3 py-1.5 rounded-lg border border-border bg-surface text-[14px] text-on-surface text-right tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                          )
                        ) : (
                          <span className={`text-[14px] font-semibold tabular-nums ${isRejected && ind.flagged ? "text-danger" : "text-on-surface"}`}>{ind.realization !== null ? String(ind.realization) : "—"}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div className="p-4 bg-surface-subtle flex items-center justify-between">
                  <span className="text-[14px] font-semibold text-on-surface">Total nilai (100%)</span>
                  <span className={`text-[16px] font-semibold tabular-nums ${isApproved ? "text-on-success-soft" : isRejected ? "text-on-surface" : "text-primary"}`}>{formatIndoNumber(liveTotalScore, 1)}</span>
                </div>
              </div>

              <div className="hidden md:block w-full overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-subtle border-b border-border">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted w-12">
                        No
                      </th>
                      <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                        Indikator
                      </th>
                      <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted">
                        Satuan
                      </th>
                      <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                        Target
                      </th>
                      <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                        Bobot (%)
                      </th>
                      <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                        Realisasi
                      </th>
                      <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                        Pencapaian
                      </th>
                      <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted text-center">
                        Skor
                      </th>
                      <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                        Nilai
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {activeIndicators.map((ind, idx) => {
                      const isEmptyYesNo = isDraft && ind.unitType === "yes_no" && ind.realization === null;
                      const rowBg = isRejected && ind.flagged ? "bg-danger-soft/30" : isEmptyYesNo ? "bg-primary-soft/25" : "hover:bg-surface-subtle/60";

                      return (
                        <tr key={ind.indicatorId} className={`transition-colors ${rowBg}`}>
                          <td className="px-4 py-4 text-[14px] text-on-surface-muted tabular-nums">{idx + 1}</td>
                          <td className="px-4 py-4">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[14px] font-semibold text-on-surface">{ind.name}</span>
                              <span className="text-[12px] text-on-surface-muted">{ind.description}</span>
                            </div>
                          </td>
                          <td className="px-3 py-4 text-[14px] text-on-surface-subtle whitespace-nowrap">{ind.unitName}</td>
                          <td className="px-3 py-4 text-[14px] text-on-surface text-right tabular-nums">{ind.target}</td>
                          <td className="px-3 py-4 text-[14px] text-on-surface text-right tabular-nums">{ind.weight}</td>
                          <td className="px-4 py-4 text-right">
                            {isDraft ? (
                              ind.unitType === "yes_no" ? (
                                <div role="group" aria-label={`Realisasi ${ind.name}`} className={`inline-flex rounded-lg bg-surface p-0.5 ${ind.realization === null ? "border-2 border-primary ring-2 ring-primary/20" : "border border-border"}`}>
                                  <button
                                    type="button"
                                    onClick={() => handleRealizationChange(ind.indicatorId, "Ya")}
                                    className={`px-3 py-1 rounded text-[12px] font-medium transition-colors ${ind.realization === "Ya" ? "bg-primary text-on-primary" : "text-on-surface-subtle hover:bg-surface-subtle"}`}
                                  >
                                    Ya
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRealizationChange(ind.indicatorId, "Tidak")}
                                    className={`px-3 py-1 rounded text-[12px] font-medium transition-colors ${ind.realization === "Tidak" ? "bg-primary text-on-primary" : "text-on-surface-subtle hover:bg-surface-subtle"}`}
                                  >
                                    Tidak
                                  </button>
                                </div>
                              ) : (
                                <input
                                  type="number"
                                  value={ind.realization === null ? "" : ind.realization}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    handleRealizationChange(ind.indicatorId, raw === "" ? null : Number(raw));
                                  }}
                                  placeholder="0"
                                  aria-label={`Realisasi ${ind.name}`}
                                  className="w-28 px-3 py-1.5 rounded-lg border border-border bg-surface text-[14px] text-on-surface text-right tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                                />
                              )
                            ) : (
                              <span className={`text-[14px] font-semibold tabular-nums ${isRejected && ind.flagged ? "text-danger" : "text-on-surface"}`}>{ind.realization !== null ? String(ind.realization) : "—"}</span>
                            )}
                          </td>
                          <td className="px-3 py-4 text-[14px] text-on-surface text-right tabular-nums">{ind.achievementPct !== null ? `${ind.achievementPct}%` : "—"}</td>
                          <td className="px-3 py-4 text-center">
                            {ind.score !== null ? (
                              <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-[12px] font-medium tabular-nums ${getScoreColorClass(ind.score)}`}>{ind.score}</span>
                            ) : (
                              <span className="text-[14px] text-on-surface-muted">—</span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-[14px] font-semibold text-on-surface text-right tabular-nums">{formatIndoNumber(ind.weightedValue, 1)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-surface-subtle border-t border-border">
                    <tr>
                      <td colSpan={4} className="px-4 py-3.5 text-[14px] font-semibold text-on-surface">
                        Total nilai
                      </td>
                      <td className="px-3 py-3.5 text-[12px] font-medium text-on-surface-muted text-right tabular-nums">100%</td>
                      <td colSpan={3} />
                      <td className={`px-4 py-3.5 text-[16px] font-semibold text-right tabular-nums ${isApproved ? "text-on-success-soft" : isRejected ? "text-on-surface" : "text-primary"}`}>{formatIndoNumber(liveTotalScore, 1)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Collapsible Riwayat Revisi */}
            {assessment.revisionHistory.length > 0 && (
              <details open={isRejected} className="bg-surface border border-border rounded-xl card-shadow overflow-hidden group">
                <summary className="px-4 sm:px-6 py-4 flex items-center justify-between cursor-pointer select-none hover:bg-surface-subtle transition-colors list-none">
                  <div className="flex items-center gap-2.5">
                    <History className="w-4.5 h-4.5 text-on-surface-muted" />
                    <span className="text-[16px] font-semibold text-on-surface">Riwayat revisi</span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium tabular-nums">{assessment.revisionHistory.length}</span>
                  </div>
                  <ChevronDown className="w-5 h-5 text-on-surface-muted transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-4 sm:px-6 pb-5 pt-2 border-t border-border divide-y divide-border">
                  {assessment.revisionHistory.map((log) => (
                    <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[14px] font-semibold text-on-surface">{log.title}</span>
                        <span className="text-[12px] text-on-surface-muted">{log.detail}</span>
                      </div>
                      <span className="text-[12px] text-on-surface-muted tabular-nums shrink-0">{log.timestamp}</span>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>

          {/* Right Column: Catatan Penilai + Jalur / Alur Persetujuan */}
          <aside className="lg:col-span-3 flex flex-col gap-5 sm:gap-6">
            {isDraft ? (
              <article className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-3">
                <header>
                  <h2 className="text-[16px] font-semibold text-on-surface">Catatan Penilai</h2>
                </header>
                <textarea
                  rows={4}
                  value={evaluatorNote}
                  onChange={(e) => setEvaluatorNote(e.target.value)}
                  placeholder="Tambahkan catatan untuk karyawan atau approver..."
                  aria-label="Catatan Penilai"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </article>
            ) : (
              !isRejected && (
                <article className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-2">
                  <h2 className="text-[16px] font-semibold text-on-surface">Catatan Penilai</h2>
                  <p className="text-[14px] leading-5 text-on-surface-subtle">{assessment.evaluatorNote || "Tidak ada catatan penilai."}</p>
                </article>
              )
            )}

            {/* Jalur / Alur Persetujuan */}
            <article className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-5">
              <h2 className="text-[16px] font-semibold text-on-surface">{isDraft ? "Jalur Persetujuan" : "Alur Persetujuan"}</h2>

              <ol className="flex flex-col gap-5">
                {flowSteps.map((step) => {
                  if (isDraft) {
                    return (
                      <li key={step.level} className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-full bg-surface-muted text-on-surface-subtle flex items-center justify-center shrink-0 text-[12px] font-medium tabular-nums">{step.level}</span>
                        <div className="flex flex-col">
                          <span className="text-[12px] font-medium text-on-surface-muted">Level {step.level}</span>
                          <span className="text-[14px] font-semibold text-on-surface">{step.approverName}</span>
                        </div>
                      </li>
                    );
                  }

                  return (
                    <li key={step.level} className="flex items-start gap-3.5">
                      {step.status === "disetujui" && (
                        <span className="w-7 h-7 rounded-full bg-success-soft text-success flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                        </span>
                      )}
                      {step.status === "menunggu" && (
                        <span className="w-7 h-7 rounded-full bg-warning-soft flex items-center justify-center shrink-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-warning animate-pulse" aria-hidden="true" />
                        </span>
                      )}
                      {step.status === "ditolak" && (
                        <span className="w-7 h-7 rounded-full bg-danger-soft text-danger flex items-center justify-center shrink-0">
                          <XCircle className="w-4 h-4" />
                        </span>
                      )}
                      {step.status === "belum_giliran" && (
                        <span className="w-7 h-7 rounded-full bg-surface-muted text-on-surface-muted flex items-center justify-center shrink-0">
                          <span className="w-2 h-2 rounded-full bg-on-surface-muted" aria-hidden="true" />
                        </span>
                      )}

                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-[14px] font-semibold ${step.status === "belum_giliran" ? "text-on-surface-muted" : "text-on-surface"}`}>
                            Level {step.level} • {step.approverName}
                          </span>

                          {step.status === "disetujui" && <span className="px-2 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[12px] font-medium">Disetujui</span>}
                          {step.status === "menunggu" && <span className="px-2 py-0.5 rounded-full bg-warning-soft text-on-warning-soft text-[12px] font-medium">Menunggu</span>}
                          {step.status === "ditolak" && <span className="px-2 py-0.5 rounded-full bg-danger-soft text-on-danger-soft text-[12px] font-medium">Ditolak</span>}
                          {step.status === "belum_giliran" && <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">Belum giliran</span>}
                        </div>

                        {step.timestamp && <span className="text-[12px] text-on-surface-muted tabular-nums">{step.timestamp}</span>}

                        {step.status === "menunggu" && <span className="text-[12px] text-on-surface-muted">{canCurrentUserApprove ? "Menunggu persetujuan Anda" : `Menunggu tinjauan ${step.approverName}`}</span>}

                        {step.note && (
                          <p className={`text-[12px] rounded px-2.5 py-1.5 mt-0.5 border ${step.status === "ditolak" ? "text-on-danger-soft bg-danger-soft/60 border-danger/20" : "text-on-surface-subtle bg-surface-subtle border-border"}`}>
                            &ldquo;{step.note}&rdquo;
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </article>
          </aside>
        </div>
      </main>

      {/* Sticky Bottom Approval Bar when currentUser is the active approver */}
      {canCurrentUserApprove && (
        <div className="sticky bottom-0 z-30 bg-surface border-t border-border px-4 sm:px-6 lg:px-8 py-3 sm:py-4 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <p className="text-[13px] sm:text-[14px] text-on-surface-muted">
            Anda meninjau sebagai <span className="font-semibold text-on-surface">{currentUser.name}</span> ({currentUser.roleLabel})
          </p>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button type="button" onClick={() => setRejectOpen(true)} className="flex-1 sm:flex-none px-5 py-2.5 rounded-lg bg-surface border border-danger text-danger hover:bg-danger-soft text-[14px] font-medium transition-colors">
              Tolak
            </button>
            <button type="button" onClick={() => setApproveOpen(true)} className="flex-1 sm:flex-none px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors">
              Setujui
            </button>
          </div>
        </div>
      )}

      {/* Delete Draft Confirmation Modal */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-md bg-surface border border-border rounded-xl p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-full bg-danger-soft text-danger flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="text-[16px] font-semibold text-on-surface">Hapus draft penilaian?</h3>
                <p className="text-[14px] text-on-surface-muted">
                  Draft penilaian {employee.name} periode {assessment.periodLabel} akan dihapus permanen dan tidak dapat dikembalikan.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button type="button" onClick={() => setConfirmDeleteOpen(false)} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium">
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmDeleteOpen(false);
                  const res = await deleteAssessment(assessment.id);
                  if (res.ok) router.push("/assessment");
                }}
                className="px-4 py-2 rounded-lg bg-danger hover:bg-danger/90 text-on-danger text-[14px] font-medium"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approval / Rejection Drawers */}
      <ApproveAssessmentDrawer
        assessment={assessment}
        employee={employee}
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        onConfirm={async (note) => {
          const res = await approveAssessment(assessment.id, note);
          if (res.ok) setApproveOpen(false);
        }}
      />

      <RejectAssessmentDrawer
        assessment={assessment}
        employee={employee}
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        onConfirm={async (reason) => {
          const res = await rejectAssessment(assessment.id, reason);
          if (res.ok) setRejectOpen(false); // gagal: toast tampil, drawer tetap terbuka
        }}
      />
    </AppShell>
  );
}

// useParams/useSearchParams hanya tersedia saat request, jadi wajib di dalam Suspense (cacheComponents)
export default function AssessmentDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <AssessmentDetailPageContent />
    </Suspense>
  );
}
