"use client";

import { Can } from "@/components/Can";
import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart2, CheckCircle2, Clock, FileEdit, Plus, PlusCircle, Target } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AvatarCircle, ScorePill, StatusBadge } from "@/components/StatusBadge";
import { usePerforma } from "@/context/PerformaContext";
import { NO_ASSESSMENTS, useAssessments, usePendingApprovals } from "@/hooks/use-assessments";
import { monthNumber } from "@/lib/api/assessments";
import { formatIndoNumber, getRoundedScoreLevel } from "@/lib/kpi-calc";

export default function DashboardPage() {
  const router = useRouter();
  const { currentUser, selectedPeriod, openNewAssessmentDrawer } = usePerforma();

  // periode "Maret 2026" -> bulan 3, tahun 2026; disaring di server
  const [periodMonthName, periodYear] = selectedPeriod.split(" ");
  const periodQ = useAssessments({
    month: monthNumber(periodMonthName) || undefined,
    year: Number(periodYear) || undefined,
  });
  const periodAssessments = periodQ.data ?? NO_ASSESSMENTS;

  const pendingQ = usePendingApprovals({ enabled: !!currentUser });
  const pendingForMe = pendingQ.data ?? NO_ASSESSMENTS;

  const waitingItems = useMemo(() => {
    if (pendingForMe.length > 0) return pendingForMe;
    return periodAssessments.filter((a) => a.status === "menunggu");
  }, [pendingForMe, periodAssessments]);

  const draftCount = useMemo(() => periodAssessments.filter((a) => a.status === "draft").length, [periodAssessments]);

  const approvedCount = useMemo(() => periodAssessments.filter((a) => a.status === "disetujui").length, [periodAssessments]);

  const avgScore = useMemo(() => {
    if (periodAssessments.length === 0) return 0;
    const sum = periodAssessments.reduce((acc, a) => acc + a.totalScore, 0);
    return sum / periodAssessments.length;
  }, [periodAssessments]);

  const distribution = useMemo(() => {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    periodAssessments.forEach((a) => {
      const lvl = getRoundedScoreLevel(a.totalScore);
      counts[lvl] += 1;
    });
    const maxCount = Math.max(1, ...Object.values(counts));
    return [1, 2, 3, 4, 5].map((lvl) => {
      const count = counts[lvl as 1 | 2 | 3 | 4 | 5];
      const pct = Math.max(count > 0 ? 14 : 4, Math.round((count / maxCount) * 84));
      return { level: lvl, count, pct };
    });
  }, [periodAssessments]);

  const recentAssessments = useMemo(() => periodAssessments.slice(0, 6), [periodAssessments]);

  const completionPct = periodAssessments.length ? Math.round((approvedCount / periodAssessments.length) * 100) : 0;

  return (
    <AppShell breadcrumbs={[{ label: "Performa", href: "/" }, { label: "Dashboard" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {periodQ.isPending && (
          <p role="status" className="text-[13px] text-on-surface-muted">
            Memuat ringkasan penilaian...
          </p>
        )}
        {periodQ.isError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat penilaian: {periodQ.error.message}
          </div>
        )}

        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">Dashboard</h1>
            <p className="text-[13px] sm:text-[14px] leading-5 text-on-surface-muted">Ringkasan penilaian KPI periode {selectedPeriod}</p>
          </div>
          <Can permission="kpi.assess">
            <button
              type="button"
              onClick={openNewAssessmentDrawer}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Buat penilaian</span>
            </button>
          </Can>
        </div>

        {/* Four Stat Cards */}
        <section aria-label="Ringkasan statistik" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 items-stretch">
          {/* Stat 1 */}
          <Link href="/approval" className="h-full bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col justify-between gap-3 hover:border-primary/40 transition-colors">
            <header className="flex items-center justify-between gap-3">
              <h2 className="text-[14px] font-normal text-on-surface-muted">Menunggu persetujuan saya</h2>
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-warning-soft text-on-warning-soft shrink-0">
                <Clock className="w-5 h-5" />
              </span>
            </header>
            <div className="flex flex-col gap-1">
              <p className="text-[28px] leading-9 font-bold tracking-[-0.5px] text-on-surface tabular-nums">{pendingForMe.length}</p>
              <p className="text-[12px] leading-4 text-on-surface-muted">{pendingForMe.length > 0 ? "Batas tinjau 31 Mar 2026" : "Semua antrean selesai ditinjau"}</p>
            </div>
          </Link>

          {/* Stat 2 */}
          <Link href="/assessment?status=draft" className="h-full bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col justify-between gap-3 hover:border-primary/40 transition-colors">
            <header className="flex items-center justify-between gap-3">
              <h2 className="text-[14px] font-normal text-on-surface-muted">Draft penilaian</h2>
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-surface-muted text-on-surface-subtle shrink-0">
                <FileEdit className="w-5 h-5" />
              </span>
            </header>
            <div className="flex flex-col gap-1">
              <p className="text-[28px] leading-9 font-bold tracking-[-0.5px] text-on-surface tabular-nums">{draftCount}</p>
              <p className="text-[12px] leading-4 text-on-surface-muted">Perlu dilengkapi &amp; diajukan</p>
            </div>
          </Link>

          {/* Stat 3 */}
          <Link href="/assessment?status=disetujui" className="h-full bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col justify-between gap-3 hover:border-primary/40 transition-colors">
            <header className="flex items-center justify-between gap-3">
              <h2 className="text-[14px] font-normal text-on-surface-muted">Penilaian disetujui</h2>
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-success-soft text-on-success-soft shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </span>
            </header>
            <div className="flex flex-col gap-1">
              <p className="text-[28px] leading-9 font-bold tracking-[-0.5px] text-on-surface tabular-nums">{approvedCount}</p>
              <p className="text-[12px] leading-4 text-on-success-soft tabular-nums">
                {completionPct}% selesai dari total {periodAssessments.length}
              </p>
            </div>
          </Link>

          {/* Stat 4 */}
          <article className="h-full bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col justify-between gap-3">
            <header className="flex items-center justify-between gap-3">
              <h2 className="text-[14px] font-normal text-on-surface-muted">Rata-rata nilai</h2>
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-primary-soft text-primary shrink-0">
                <BarChart2 className="w-5 h-5" />
              </span>
            </header>
            <div className="flex flex-col gap-1">
              <p className="text-[28px] leading-9 font-bold tracking-[-0.5px] text-on-surface tabular-nums">{formatIndoNumber(avgScore, 1)}</p>
              <p className="text-[12px] leading-4 text-on-surface-muted">{avgScore > 0 ? `+${avgScore} poin dari bulan lalu` : "Belum ada penilaian"}</p>
            </div>
          </article>
        </section>

        {/* Main 2/3 Left & 1/3 Right Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 2/3: Penilaian terbaru */}
          <article className="lg:col-span-8 bg-surface border border-border rounded-xl card-shadow overflow-hidden">
            <header className="px-4 sm:px-6 py-4 border-b border-border flex items-center justify-between gap-4">
              <h2 className="text-[16px] font-semibold text-on-surface">Penilaian terbaru</h2>
              <Link href="/assessment" className="text-[12px] font-medium text-primary hover:text-primary-hover transition-colors">
                Lihat semua
              </Link>
            </header>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-border">
              {recentAssessments.map((asmt) => {
                const emp = asmt.employee;
                if (!emp) return null;
                return (
                  <button key={`m-${asmt.id}`} type="button" onClick={() => router.push(`/assessment/${asmt.id}`)} className="w-full p-4 text-left hover:bg-surface-subtle transition-colors flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="md" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[14px] font-semibold text-on-surface truncate">{emp.name}</span>
                          <span className="text-[12px] text-on-surface-muted truncate">
                            {emp.positionName} {emp.departmentName}
                          </span>
                        </div>
                      </div>
                      <ScorePill score={asmt.totalScore} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pl-12">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] text-on-surface-subtle">{asmt.periodLabel}</span>
                        <StatusBadge status={asmt.status} />
                      </div>
                      <span className="text-[11px] text-on-surface-muted tabular-nums">{asmt.updatedAt}</span>
                    </div>
                  </button>
                );
              })}
              {recentAssessments.length === 0 && <p className="px-4 py-10 text-center text-[14px] text-on-surface-muted">Belum ada penilaian pada periode {selectedPeriod}.</p>}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-subtle border-b border-border">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-[12px] font-medium text-on-surface-muted">
                      Karyawan
                    </th>
                    <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                      Periode
                    </th>
                    <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                      Nilai
                    </th>
                    <th scope="col" className="px-4 py-3 text-[12px] font-medium text-on-surface-muted">
                      Status
                    </th>
                    <th scope="col" className="px-6 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                      Diperbarui
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentAssessments.map((asmt) => {
                    const emp = asmt.employee;
                    if (!emp) return null;
                    return (
                      <tr key={asmt.id} onClick={() => router.push(`/assessment/${asmt.id}`)} className="hover:bg-surface-subtle transition-colors cursor-pointer">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="md" />
                            <div className="flex flex-col">
                              <span className="text-[14px] font-semibold text-on-surface">{emp.name}</span>
                              <span className="text-[12px] text-on-surface-muted">
                                {emp.positionName} {emp.departmentName}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{asmt.periodLabel}</td>
                        <td className="px-4 py-3.5">
                          <ScorePill score={asmt.totalScore} />
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={asmt.status} />
                        </td>
                        <td className="px-6 py-3.5 text-right text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">{asmt.updatedAt}</td>
                      </tr>
                    );
                  })}
                  {recentAssessments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-[14px] text-on-surface-muted">
                        Belum ada penilaian pada periode {selectedPeriod}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>

          {/* Right 1/3: Perlu tindakan Anda & Pintasan */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <article className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-4">
              <header className="flex items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold text-on-surface">Perlu tindakan Anda</h2>
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-warning-soft text-on-warning-soft text-[12px] font-medium tabular-nums">{waitingItems.length}</span>
              </header>

              <div className="flex flex-col divide-y divide-border">
                {waitingItems.slice(0, 3).map((item) => {
                  const emp = item.employee;
                  if (!emp) return null;
                  return (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[14px] font-semibold text-on-surface truncate">{emp.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] text-on-surface-muted">{item.periodLabel}</span>
                          <span className="px-1.5 py-0.5 rounded bg-primary-soft text-on-primary-soft text-[12px] font-medium">Level {item.currentLevel || 1}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => router.push(`/assessment/${item.id}`)}
                        className="px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[12px] font-medium transition-colors shrink-0"
                      >
                        Tinjau
                      </button>
                    </div>
                  );
                })}
                {waitingItems.length === 0 && <p className="text-[13px] text-on-surface-muted py-4 text-center">Tidak ada penilaian yang menunggu tindakan saat ini.</p>}
              </div>
            </article>

            {/* Pintasan */}
            <article className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-4">
              <header>
                <h2 className="text-[16px] font-semibold text-on-surface">Pintasan</h2>
              </header>
              <div className="flex flex-col gap-2.5">
                <Can permission="kpi.assess">
                  <button
                    type="button"
                    onClick={openNewAssessmentDrawer}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors"
                  >
                    <PlusCircle className="w-4.5 h-4.5" />
                    <span>Buat penilaian</span>
                  </button>
                </Can>
                <Can permission="kpi.view">
                  <Link href="/indicator" className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
                    <Target className="w-4.5 h-4.5" />
                    <span>Lihat indikator</span>
                  </Link>
                </Can>
              </div>
            </article>
          </div>
        </section>

        {/* Bottom: Distribusi nilai periode ini */}
        <section className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-5">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-[16px] font-semibold text-on-surface">Distribusi nilai periode ini</h2>
              <p className="text-[12px] text-on-surface-muted">Sebaran skor KPI karyawan dari Level 1 hingga Level 5 pada {selectedPeriod}</p>
            </div>
            <span className="text-[12px] font-medium text-on-surface-muted tabular-nums">Total: {periodAssessments.length} penilaian</span>
          </header>

          <div className="grid grid-cols-5 gap-2 sm:gap-4 lg:gap-6 items-end pt-2">
            {distribution.map((bar) => {
              const barColor = bar.level === 1 ? "bg-score-1" : bar.level === 2 ? "bg-score-2" : bar.level === 3 ? "bg-score-3" : bar.level === 4 ? "bg-score-4" : "bg-score-5";
              return (
                <div key={bar.level} className="flex flex-col items-center gap-1.5 sm:gap-2 min-w-0">
                  <span className="text-[12px] font-medium text-on-surface tabular-nums">{bar.count}</span>
                  <div className="w-full h-28 sm:h-36 bg-surface-subtle rounded-lg flex items-end p-1">
                    <div style={{ height: `${bar.pct}%` }} title={`Level ${bar.level}: ${bar.count} karyawan`} className={`w-full rounded ${barColor} transition-all duration-300`} />
                  </div>
                  <span className="text-[11px] sm:text-[12px] font-medium text-on-surface-muted text-center whitespace-nowrap">Level {bar.level}</span>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </AppShell>
  );
}
