"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Building2, Plus, Settings, Target } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRecentModuleIds } from "@/components/ModuleSwitcher";
import { usePerforma } from "@/context/PerformaContext";

import { NO_ASSESSMENTS, usePendingApprovals } from "@/hooks/use-assessments";
import { useAppModules } from "@/hooks/use-app-modules";
import { useTotal } from "@/hooks/use-paginated";
import { qk } from "@/lib/query-keys";

function BerandaContent() {
  const { currentUser, can } = usePerforma();
  const { trackModuleVisit } = useRecentModuleIds();

  const modules = useAppModules();
  const masterModule = modules.find((m) => m.id === "master");
  const settingModule = modules.find((m) => m.id === "setting");
  const canViewUsers = can("user.view");

  // hanya jumlahnya yang dibutuhkan, jadi tidak perlu memuat seluruh data
  const employeeTotal = useTotal(qk.master("employees-total"), "/master/employees", { enabled: !!masterModule && can("master.view") });
  const departmentTotal = useTotal(qk.master("departments-total"), "/master/departments", { enabled: !!masterModule && can("master.view") });
  const userTotal = useTotal(qk.setting("users-total"), "/setting/users", { enabled: canViewUsers });

  const firstName = useMemo(() => {
    if (!currentUser?.name) return "Pengguna";
    return currentUser.name.trim().split(/\s+/)[0] || currentUser.name;
  }, [currentUser]);

  const pendingQ = usePendingApprovals({ enabled: !!currentUser, poll: true });
  const pendingApprovals = pendingQ.data ?? NO_ASSESSMENTS;

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-6 sm:gap-8 w-full">
      {/* Greeting Header */}
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.3px] text-on-surface leading-tight">Selamat datang, {firstName}</h1>
        <p className="text-[14px] text-on-surface-muted leading-relaxed">Pilih modul untuk mulai bekerja. Anda juga bisa berpindah modul kapan saja dari pojok kiri atas.</p>
      </div>

      {/* Section MODUL */}
      <section aria-labelledby="heading-modul" className="flex flex-col gap-4">
        <h2 id="heading-modul" className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
          MODUL
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
          {/* Card 1: Penilaian KPI */}
          <Link href="/" onClick={() => trackModuleVisit("kpi")} className="group min-h-50 bg-surface border border-border hover:border-primary rounded-xl p-5 card-shadow flex flex-col justify-between gap-4 transition-colors">
            <div className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <span className="w-11 h-11 rounded-lg bg-primary-soft text-on-primary-soft flex items-center justify-center shrink-0">
                  <Target className="w-5.5 h-5.5" />
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-[16px] font-semibold tracking-[-0.1px] text-on-surface">Penilaian KPI</h3>
                <p className="text-[12px] text-on-surface-muted leading-relaxed line-clamp-2">Kelola target indikator, penilaian karyawan, dan alur persetujuan berkala.</p>
              </div>
            </div>
            <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
              <span className={`text-[12px] font-medium truncate tabular-nums ${pendingApprovals.length > 0 ? "text-warning" : "text-on-surface-muted"}`}>
                {pendingApprovals.length > 0 ? `${pendingApprovals.length} penilaian menunggu persetujuan Anda` : "Semua persetujuan telah ditinjau"}
              </span>
              <span className="text-[12px] font-medium text-primary shrink-0 group-hover:translate-x-0.5 transition-transform">Buka →</span>
            </div>
          </Link>

          {/* Card 4: Dashed Placeholder Card */}
          <div className="min-h-50 rounded-xl border-2 border-dashed border-border-strong bg-surface-subtle/60 p-6 flex flex-col items-center justify-center text-center gap-2.5">
            <span className="w-10 h-10 rounded-full bg-surface border border-border flex items-center justify-center text-on-surface-muted">
              <Plus className="w-5 h-5" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-[14px] font-semibold text-on-surface-subtle">Modul lain akan ditambahkan</p>
              <p className="text-[12px] text-on-surface-muted max-w-65">Setiap modul baru otomatis muncul di sini dan di pemilih modul.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section ADMINISTRASI */}
      {(masterModule || settingModule) && (
        <section aria-labelledby="heading-administrasi" className="flex flex-col gap-4">
          <h2 id="heading-administrasi" className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
            ADMINISTRASI
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
            {/* Card 1: Master Data */}
            {masterModule && (
              <Link
                href={masterModule.href ?? "/home"}
                onClick={() => trackModuleVisit("master")}
                className="group min-h-50 bg-surface border border-border hover:border-sky-accent rounded-xl p-5 card-shadow flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="w-11 h-11 rounded-lg bg-sky-soft text-on-sky-soft flex items-center justify-center shrink-0">
                      <Building2 className="w-5.5 h-5.5" />
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-[16px] font-semibold tracking-[-0.1px] text-on-surface">Master Data</h3>
                    <p className="text-[12px] text-on-surface-muted leading-relaxed line-clamp-2">Atur bagan struktur organisasi, data karyawan, perusahaan, area, dan jabatan.</p>
                  </div>
                </div>
                <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                  <span className="text-[12px] text-on-surface-muted truncate tabular-nums">{can("master.view") ? `${employeeTotal ?? "…"} karyawan · ${departmentTotal ?? "…"} departemen` : "Bagan struktur"}</span>
                  <span className="text-[12px] font-medium text-on-sky-soft shrink-0 group-hover:translate-x-0.5 transition-transform">Buka →</span>
                </div>
              </Link>
            )}

            {/* Card 2: Pengaturan */}
            {settingModule && (
              <Link
                href={settingModule.href ?? "/home"}
                onClick={() => trackModuleVisit("setting")}
                className="group min-h-50 bg-surface border border-border hover:border-slate-accent rounded-xl p-5 card-shadow flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="w-11 h-11 rounded-lg bg-slate-soft text-on-slate-soft flex items-center justify-center shrink-0">
                      <Settings className="w-5.5 h-5.5" />
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-[16px] font-semibold tracking-[-0.1px] text-on-surface">Pengaturan</h3>
                    <p className="text-[12px] text-on-surface-muted leading-relaxed line-clamp-2">Kelola akun pengguna, pengelompokan role, dan matriks izin akses sistem.</p>
                  </div>
                </div>
                <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                  <span className="text-[12px] text-on-surface-muted truncate tabular-nums">{canViewUsers ? `${userTotal ?? "…"} pengguna` : "Kelola akses"}</span>
                  <span className="text-[12px] font-medium text-on-slate-soft shrink-0 group-hover:translate-x-0.5 transition-transform">Buka →</span>
                </div>
              </Link>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

export default function BerandaPage() {
  return (
    <AppShell breadcrumbs={[{ label: "Performa" }, { label: "Beranda" }]}>
      <BerandaContent />
    </AppShell>
  );
}
