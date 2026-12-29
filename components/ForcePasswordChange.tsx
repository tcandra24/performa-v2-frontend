"use client";

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CheckCircle2, Circle, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/errors";

type Field = "temp" | "next" | "confirm";
type Errors = Partial<Record<Field | "general", string>>;

const EMPTY: Record<Field, string> = { temp: "", next: "", confirm: "" };
const GENERAL_ERROR = "Gagal menyimpan kata sandi baru. Periksa kembali isian Anda.";

function PasswordField({
  id,
  label,
  placeholder,
  autoComplete,
  value,
  error,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  autoComplete: string;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const [show, setShow] = useState(false);
  const tone = disabled
    ? "border-border bg-surface-muted text-on-surface-muted cursor-not-allowed"
    : error
      ? "border-danger bg-surface text-on-surface focus:border-danger focus:ring-danger/20"
      : "border-border bg-surface text-on-surface focus:border-primary focus:ring-primary/20";

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-medium text-on-surface">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full h-10 pl-3.5 pr-10 rounded-lg border text-[14px] transition-colors placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${tone}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setShow((v) => !v)}
          aria-label={`${show ? "Sembunyikan" : "Tampilkan"} ${label.toLowerCase()}`}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-md text-on-surface-muted hover:text-on-surface transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {show ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="text-[12px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Layar wajib ganti kata sandi setelah direset admin. */
export function ForcePasswordChange({ onLogout }: { onLogout: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [isSaving, setIsSaving] = useState(false);

  const rules = [
    { label: "Minimal 8 karakter", ok: form.next.length >= 8 },
    { label: "Huruf besar dan kecil", ok: /[a-z]/.test(form.next) && /[A-Z]/.test(form.next) },
    { label: "Mengandung angka", ok: /\d/.test(form.next) },
  ];
  const score = rules.filter((r) => r.ok).length;
  const strength = score === 3 ? { label: "Kuat", bar: "bg-success", text: "text-success" } : score === 2 ? { label: "Sedang", bar: "bg-warning", text: "text-warning" } : { label: "Lemah", bar: "bg-danger", text: "text-danger" };

  const set = (key: Field) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined, general: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const next: Errors = {};
    if (!form.temp) next.temp = "Kata sandi sementara wajib diisi";
    if (!form.next) next.next = "Kata sandi baru wajib diisi";
    else if (score < rules.length) next.next = "Kata sandi baru belum memenuhi semua persyaratan";
    if (!form.confirm) next.confirm = "Konfirmasi kata sandi baru wajib diisi";
    else if (form.next !== form.confirm) next.confirm = "Konfirmasi kata sandi tidak cocok";

    if (Object.keys(next).length > 0) return setErrors({ ...next, general: GENERAL_ERROR });

    setErrors({});
    setIsSaving(true);
    try {
      await api("/auth/password", { method: "PUT", body: { current_password: form.temp, password: form.next, password_confirmation: form.confirm } });
      await qc.invalidateQueries(); // status akun disegarkan, lalu aplikasi terbuka
    } catch (err) {
      const fields = err instanceof ApiError ? err.errors : undefined;
      const temp = fields?.current_password?.[0];
      const password = fields?.password?.[0];
      setErrors({ temp, next: password, general: temp || password ? GENERAL_ERROR : errorMessage(err, GENERAL_ERROR) });
      setIsSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4 sm:p-8">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        aria-labelledby="page-title"
        className="w-full max-w-110 bg-surface border border-border rounded-xl p-6 sm:p-8 card-shadow flex flex-col gap-6"
      >
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-lg bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-[16px] font-semibold text-on-surface tracking-tight">Performa</span>
        </div>

        <header className="flex flex-col gap-1.5">
          <h1 id="page-title" className="text-[22px] sm:text-[24px] leading-8 font-semibold text-on-surface text-balance">
            Buat kata sandi baru
          </h1>
          <p className="text-[14px] leading-5 text-on-surface-muted text-pretty">Anda masuk dengan kata sandi sementara. Ganti dulu sebelum melanjutkan.</p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <PasswordField id="temp-password" label="Kata sandi sementara" placeholder="Masukkan kata sandi sementara" autoComplete="current-password" value={form.temp} error={errors.temp} disabled={isSaving} onChange={set("temp")} />

          <div className="flex flex-col gap-2">
            <PasswordField id="new-password" label="Kata sandi baru" placeholder="Masukkan kata sandi baru" autoComplete="new-password" value={form.next} error={errors.next} disabled={isSaving} onChange={set("next")} />

            <div className="flex items-center gap-2 pt-1">
              <div className="flex-1 grid grid-cols-3 gap-1.5">
                {rules.map((r, i) => (
                  <span key={r.label} className={`h-1.5 rounded-full transition-colors ${form.next && i < score ? strength.bar : "bg-border"}`} />
                ))}
              </div>
              <span className={`text-[12px] font-medium min-w-11.5 text-right ${form.next ? strength.text : "text-on-surface-muted"}`}>{strength.label}</span>
            </div>

            <ul className="flex flex-col gap-1.5 pt-1 text-[12px]">
              {rules.map((r) => (
                <li key={r.label} className={`flex items-center gap-2 transition-colors ${r.ok ? "text-success" : "text-on-surface-muted"}`}>
                  {r.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Circle className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  <span>{r.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <PasswordField id="confirm-password" label="Konfirmasi kata sandi baru" placeholder="Ulangi kata sandi baru" autoComplete="new-password" value={form.confirm} error={errors.confirm} disabled={isSaving} onChange={set("confirm")} />

          <AnimatePresence>
            {errors.general && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="rounded-lg bg-danger-soft border border-danger/30 px-3.5 py-2.5 flex items-start gap-2.5 text-on-danger-soft"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-danger" aria-hidden="true" />
                <span className="text-[14px] leading-5">{errors.general}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="submit"
              disabled={isSaving}
              aria-busy={isSaving}
              className={`w-full h-10 inline-flex items-center justify-center gap-2 px-4 rounded-lg text-on-primary text-[14px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 ${isSaving ? "bg-primary opacity-80 cursor-wait" : "bg-primary hover:bg-primary-hover cursor-pointer"}`}
            >
              {isSaving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{isSaving ? "Menyimpan..." : "Simpan dan lanjutkan"}</span>
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={onLogout}
              className="w-full h-9 inline-flex items-center justify-center px-4 rounded-lg text-[14px] font-medium text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </form>
      </motion.section>
    </main>
  );
}
