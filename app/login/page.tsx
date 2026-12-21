"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Eye, EyeOff } from "lucide-react";
import { useLogin } from "@/hooks/use-auth";
import Image from "next/image";

export default function LoginPage() {
  const router = useRouter();
  const loginMut = useLogin();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    loginMut.mutate(
      { email, password },
      {
        onSuccess: () => router.push("/"),
        onError: (err) => setErrorMsg(err.message || "Tidak dapat terhubung ke server."),
      },
    );
  };

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-surface">
      {/* Left Half: Brand Panel */}
      <section className="brand-gradient text-on-primary p-6 sm:p-10 lg:p-16 flex flex-col justify-between gap-6 sm:gap-10 lg:gap-12 relative overflow-hidden">
        <div className="flex items-center gap-3 relative z-10">
          {/* <span className="w-10 h-10 rounded-lg bg-surface/15 border border-on-primary/20 flex items-center justify-center shrink-0">
            <Activity className="w-[22px] h-[22px] text-on-primary" />
          </span> */}
          <Image src="/favicon.png" alt="Performa Fuboru Indonesia" width={32} height={32} className="rounded-lg" />
          <span className="text-[20px] font-semibold tracking-tight text-on-primary">Performa</span>
        </div>

        <div className="flex flex-col gap-5 sm:gap-8 max-w-lg relative z-10">
          <h1 className="text-[24px] sm:text-[28px] leading-8 sm:leading-[36px] font-bold tracking-[-0.5px] text-on-primary text-balance">Penilaian kinerja yang jelas dan adil</h1>

          <ul className="flex flex-col gap-2.5 sm:gap-3.5">
            <li className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-surface/15 flex items-center justify-center shrink-0">
                <Check className="w-4 h-4 text-on-primary" />
              </span>
              <span className="text-[14px] leading-5 text-on-primary">Indikator terukur</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-surface/15 flex items-center justify-center shrink-0">
                <Check className="w-4 h-4 text-on-primary" />
              </span>
              <span className="text-[14px] leading-5 text-on-primary">Persetujuan berjenjang</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-surface/15 flex items-center justify-center shrink-0">
                <Check className="w-4 h-4 text-on-primary" />
              </span>
              <span className="text-[14px] leading-5 text-on-primary">Laporan PDF resmi</span>
            </li>
          </ul>

          {/* Abstract Chart Card */}
          <div className="hidden sm:block pt-2 lg:pt-4">
            <div className="rounded-xl bg-surface/10 border border-on-primary/15 p-5">
              <svg viewBox="0 0 360 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-28" aria-hidden="true">
                <line x1="0" y1="100" x2="360" y2="100" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                <line x1="0" y1="65" x2="360" y2="65" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="4 4" />
                <line x1="0" y1="30" x2="360" y2="30" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="4 4" />
                <rect x="24" y="68" width="32" height="32" rx="6" fill="rgba(255,255,255,0.22)" />
                <rect x="84" y="50" width="32" height="50" rx="6" fill="rgba(255,255,255,0.28)" />
                <rect x="144" y="38" width="32" height="62" rx="6" fill="rgba(255,255,255,0.36)" />
                <rect x="204" y="22" width="32" height="78" rx="6" fill="rgba(255,255,255,0.48)" />
                <rect x="264" y="14" width="32" height="86" rx="6" fill="rgba(20,184,166,0.75)" />
                <path d="M40 60 L100 42 L160 32 L220 18 L280 10 L336 16" stroke="rgba(255,255,255,0.85)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="280" cy="10" r="4.5" fill="#14B8A6" stroke="#FFFFFF" strokeWidth="2" />
              </svg>
            </div>
          </div>
        </div>

        <div className="relative z-10">
          <p className="text-[12px] text-on-primary/80">Sistem Penilaian KPI &amp; Persetujuan Karyawan</p>
        </div>
      </section>

      {/* Right Half: Login Card */}
      <section className="bg-surface flex items-center justify-center p-4 sm:p-8 lg:p-16">
        <div className="w-full max-w-[420px] flex flex-col gap-5">
          <div className="bg-surface border border-border rounded-xl p-5 sm:p-8 card-shadow flex flex-col gap-6">
            <header className="flex flex-col gap-1.5">
              <h2 className="text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">Masuk ke Performa</h2>
              <p className="text-[14px] leading-5 text-on-surface-muted">Gunakan akun yang diberikan administrator</p>
            </header>

            {errorMsg && (
              <div role="alert" className="rounded-lg bg-danger-soft border border-danger/30 px-4 py-3 flex items-center gap-2.5 text-on-danger-soft">
                <AlertCircle className="w-[18px] h-[18px] text-danger shrink-0" />
                <span className="text-[12px] font-medium">{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-email" className="text-[12px] font-medium text-on-surface">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="nama@perusahaan.co.id"
                  required
                  className={`w-full px-3.5 py-2.5 rounded-lg border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${
                    errorMsg ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border focus:border-primary focus:ring-primary/20"
                  }`}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-password" className="text-[12px] font-medium text-on-surface">
                  Kata sandi
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Masukkan kata sandi"
                    required
                    className={`w-full pl-3.5 pr-10 py-2.5 rounded-lg border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${
                      errorMsg ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border focus:border-primary focus:ring-primary/20"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-muted hover:text-on-surface transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginMut.isPending}
                className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loginMut.isPending ? "Memproses..." : "Masuk"}
              </button>
            </form>

            <footer className="pt-3 border-t border-border text-center">
              <p className="text-[12px] text-on-surface-muted">Lupa kata sandi? Hubungi administrator</p>
            </footer>
          </div>
        </div>
      </section>
    </main>
  );
}
