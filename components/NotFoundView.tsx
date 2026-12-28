"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, Building2, Home, Settings, Target } from "lucide-react";

export function NotFoundView() {
  const router = useRouter();

  const handleGoBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/home");
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between overflow-hidden bg-background text-on-surface">
      {/* Subtle Decorative Background */}
      <div className="pointer-events-none absolute inset-0 dot-grid-bg" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 radial-glow-bg" aria-hidden="true" />

      {/* Top Left Brand Logo Only */}
      <header className="relative z-10 w-full px-6 sm:px-10 pt-6 sm:pt-8">
        <Link href="/home" className="inline-flex items-center gap-2.5 group">
          <span className="w-8 h-8 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0 card-shadow">
            <Target className="w-[18px] h-[18px]" aria-hidden="true" />
          </span>
          <span className="text-[16px] font-semibold text-on-surface tracking-tight">Performa</span>
        </Link>
      </header>

      {/* Center Column (Max Width 520px) */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-10">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }} className="w-full max-w-[520px] flex flex-col items-center text-center">
          {/* 404 + Stylized Magnifying Glass over Broken Chart / Empty Document */}
          <div className="flex items-center justify-center gap-2 sm:gap-4 mb-6 select-none" aria-hidden="true">
            <span className="text-[96px] sm:text-[140px] font-bold leading-none tracking-tight gradient-404">4</span>

            <div className="relative w-[160px] h-[160px] sm:w-[200px] sm:h-[200px] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                {/* Soft ambient halo */}
                <circle cx="100" cy="100" r="82" fill="var(--color-primary-soft)" />
                <circle cx="100" cy="100" r="64" stroke="var(--color-border-strong)" strokeWidth="1.5" strokeDasharray="4 4" />

                {/* Floating dots */}
                <circle cx="34" cy="52" r="5" fill="var(--color-accent)" fillOpacity="0.65" />
                <circle cx="168" cy="46" r="4" fill="var(--color-primary)" fillOpacity="0.45" />
                <circle cx="174" cy="142" r="6" fill="var(--color-accent)" fillOpacity="0.4" />
                <circle cx="28" cy="146" r="3.5" fill="var(--color-primary)" fillOpacity="0.35" />

                {/* Empty Document / Broken Chart Card */}
                <rect x="48" y="42" width="96" height="112" rx="12" fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="2" />
                {/* Card top header bar */}
                <rect x="62" y="56" width="42" height="7" rx="3.5" fill="var(--color-border)" />
                <circle cx="126" cy="59.5" r="4.5" fill="var(--color-teal-soft)" />

                {/* Broken KPI bars inside document */}
                <rect x="64" y="108" width="14" height="28" rx="4" fill="var(--color-primary)" fillOpacity="0.35" />
                <rect x="86" y="92" width="14" height="44" rx="4" fill="var(--color-accent)" fillOpacity="0.45" />
                <rect x="108" y="116" width="14" height="20" rx="4" fill="var(--color-border)" />
                {/* Dashed missing bar */}
                <rect x="108" y="80" width="14" height="28" rx="4" stroke="var(--color-on-surface-muted)" strokeWidth="1.5" strokeDasharray="3 3" />

                {/* Stylized Magnifying Glass */}
                <circle cx="112" cy="104" r="34" fill="var(--color-primary-soft)" fillOpacity="0.75" stroke="var(--color-primary)" strokeWidth="4" />
                <circle cx="112" cy="104" r="24" stroke="var(--color-accent)" strokeWidth="2" strokeOpacity="0.65" />
                {/* Empty state line inside lens */}
                <path d="M103 104H121" stroke="var(--color-primary)" strokeWidth="3" strokeLinecap="round" />
                {/* Lens reflection */}
                <path d="M97 89C101 84 108 82 114 83" stroke="var(--color-surface)" strokeWidth="3" strokeLinecap="round" />
                {/* Magnifying Glass Handle */}
                <path d="M137 129L160 152" stroke="var(--color-primary)" strokeWidth="8" strokeLinecap="round" />
                <path d="M137 129L160 152" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.5" />
              </svg>
            </div>

            <span className="text-[96px] sm:text-[140px] font-bold leading-none tracking-tight gradient-404">4</span>
          </div>

          {/* Small Pill Label */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-border card-shadow mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
            <span className="text-[12px] font-medium text-on-surface-subtle">Kode galat 404</span>
          </div>

          {/* Title */}
          <h1 className="text-[28px] sm:text-[32px] font-semibold leading-tight tracking-tight text-on-surface mb-3">Halaman tidak ditemukan</h1>

          {/* Description */}
          <p className="text-[16px] leading-relaxed text-on-surface-subtle max-w-[460px] mb-8">Alamat yang Anda buka tidak ada atau sudah dipindahkan. Periksa kembali alamatnya, atau kembali ke Beranda.</p>

          {/* Primary & Secondary Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto mb-8">
            <Link
              href="/home"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <Home className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
            <button
              type="button"
              onClick={handleGoBack}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
            >
              <ArrowLeft className="w-[18px] h-[18px] text-on-surface-subtle" aria-hidden="true" />
              <span>Halaman sebelumnya</span>
            </button>
          </div>

          {/* Divider + Quick Module Chips */}
          <div className="w-full flex flex-col items-center gap-4">
            <div className="w-full flex items-center gap-3">
              <span className="flex-1 h-px bg-border" aria-hidden="true" />
              <span className="text-[12px] font-medium text-on-surface-muted shrink-0">Atau buka modul</span>
              <span className="flex-1 h-px bg-border" aria-hidden="true" />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link href="/" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-soft text-on-primary-soft border border-primary/20 hover:border-primary/40 text-[12px] font-medium transition-colors">
                <Target className="w-4 h-4" aria-hidden="true" />
                <span>Penilaian KPI</span>
              </Link>
              <Link href="/master/employees" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-soft text-on-sky-soft border border-sky-accent/20 hover:border-sky-accent/40 text-[12px] font-medium transition-colors">
                <Building2 className="w-4 h-4" aria-hidden="true" />
                <span>Master Data</span>
              </Link>
              <Link href="/setting/users" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-soft text-on-slate-soft border border-border hover:border-border-strong text-[12px] font-medium transition-colors">
                <Settings className="w-4 h-4" aria-hidden="true" />
                <span>Pengaturan</span>
              </Link>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full px-6 pb-8 text-center">
        <p className="text-[12px] text-on-surface-muted">
          Butuh bantuan?{" "}
          <a href="mailto:admin@performa.id?subject=Bantuan%20Akses%20Halaman%20Performa" className="font-medium text-primary hover:underline">
            Hubungi administrator.
          </a>
        </p>
      </footer>
    </div>
  );
}
