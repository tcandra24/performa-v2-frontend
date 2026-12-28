"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, CheckCircle2, Circle, Eye, EyeOff, Info, Laptop, ShieldCheck, Smartphone, UserX } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AvatarCircle } from "@/components/StatusBadge";
import { usePerforma } from "@/context/PerformaContext";
import { NO_ASSESSMENTS, usePendingApprovals } from "@/hooks/use-assessments";
import { useAccountActions, useProfile, useSessions } from "@/hooks/use-profile";
import { ApiError } from "@/lib/api";
import { initialsOf } from "@/lib/api/auth";
import { formatIsoTimestamp } from "@/lib/api/master";
import type { ApiProfile, ApiSession } from "@/lib/api/profile";
import { errorMessage } from "@/lib/errors";
import { getGroupLabel, getPermissionDescription, splitPermissionName } from "@/lib/permissions";

type ProfileTab = "profil" | "hak-akses" | "keamanan";

const TAB_ITEMS: { id: ProfileTab; label: string }[] = [
  { id: "profil", label: "Profil" },
  { id: "hak-akses", label: "Hak Akses" },
  { id: "keamanan", label: "Keamanan" },
];

const EMPLOYMENT_LABELS = { regular: "Karyawan tetap", outsourcing: "Outsourcing", intern: "Magang" };
const CARD = "bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-3 sm:gap-4";
const CARD_TITLE = "text-[16px] font-semibold text-on-surface";
const BADGE = "inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-medium";
const NEUTRAL = `${BADGE} bg-surface-muted text-on-surface-subtle`;
const SUCCESS = `${BADGE} bg-success-soft text-on-success-soft`;
const PRIMARY = `${BADGE} bg-primary-soft text-on-primary-soft`;

/** "hr_manager" -> "HR Manager" */
const formatRoleLabel = (name: string) =>
  name
    .split("_")
    .filter(Boolean)
    .map((w) => (w.toLowerCase() === "hr" ? "HR" : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");

const formatDate = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "—");
const formatDateTime = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
      <dt className="text-[12px] sm:text-[14px] text-on-surface-muted">{label}</dt>
      <dd className="font-medium text-on-surface sm:text-right wrap-break-words min-w-0">{children}</dd>
    </div>
  );
}

function RoleBadges({ roles, empty }: { roles: string[]; empty: string }) {
  if (roles.length === 0) return <span className={NEUTRAL}>{empty}</span>;
  return (
    <>
      {roles.map((r) => (
        <span key={r} className={PRIMARY}>
          {formatRoleLabel(r)}
        </span>
      ))}
    </>
  );
}

function StatCard({ href, label, value, warning }: { href: string; label: string; value: number; warning?: boolean }) {
  const text = warning ? "text-on-warning-soft" : "text-on-surface";
  return (
    <Link
      href={href}
      className={`group p-3.5 sm:p-4 rounded-lg border transition-colors flex flex-col justify-between gap-2.5 sm:gap-3 ${warning ? "border-warning/40 bg-warning-soft/60 hover:border-warning" : "border-border bg-surface-subtle hover:border-primary"}`}
    >
      <div className="flex items-start justify-between gap-1.5">
        <span className={`text-[12px] font-medium leading-4 ${warning ? "text-on-warning-soft" : "text-on-surface-muted"}`}>{label}</span>
        <ArrowRight className="w-4 h-4 text-on-surface-muted group-hover:text-primary shrink-0 transition-colors" aria-hidden="true" />
      </div>
      <span className={`text-[22px] sm:text-[24px] font-semibold tabular-nums ${text}`}>{value}</span>
    </Link>
  );
}

function ProfileTabContent({ profile, pendingCount }: { profile: ApiProfile; pendingCount: number }) {
  const { currentUser } = usePerforma();
  if (!currentUser) return null;
  const { employee, summary } = profile;
  const scopeTotal = summary.direct + summary.special;
  const directPct = scopeTotal > 0 ? Math.round((summary.direct / scopeTotal) * 100) : 0;
  const specialPct = scopeTotal > 0 ? 100 - directPct : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
      <div className="lg:col-span-7 flex flex-col gap-4 sm:gap-6">
        <section className={CARD}>
          <h2 className={CARD_TITLE}>Informasi Akun</h2>
          <dl className="divide-y divide-border text-[14px]">
            <Row label="Nama lengkap">{currentUser.name}</Row>
            <Row label="Email">{currentUser.email}</Row>
            <Row label="Role">
              <span className="flex flex-wrap sm:justify-end gap-1.5">
                <RoleBadges roles={profile.roles.map((r) => r.name)} empty="Belum ditetapkan" />
              </span>
            </Row>
            <Row label="Status akun">
              <span className={SUCCESS}>Aktif</span>
            </Row>
            <Row label="Akun dibuat">{formatIsoTimestamp(profile.created_at ?? undefined) || "—"}</Row>
          </dl>
          <p className="text-[12px] text-on-surface-muted sm:pt-1">Untuk mengubah data akun, hubungi administrator.</p>
        </section>

        <section className={CARD}>
          <h2 className={CARD_TITLE}>Informasi Karyawan</h2>
          {employee ? (
            <>
              <dl className="divide-y divide-border text-[14px]">
                <Row label="NIK">
                  <span className="font-mono text-[13px]">{employee.nik || "—"}</span>
                </Row>
                <Row label="Jenis karyawan">
                  <span className={NEUTRAL}>{employee.employment_type ? EMPLOYMENT_LABELS[employee.employment_type] : "—"}</span>
                </Row>
                <Row label="Jabatan">{employee.position || "—"}</Row>
                <Row label="Departemen">{employee.department || "—"}</Row>
                <Row label="Area">{employee.branch || "—"}</Row>
                <Row label="Perusahaan">{employee.company || "—"}</Row>
                <Row label="Atasan langsung">
                  {employee.manager ? (
                    <span className="flex items-center gap-2.5">
                      <AvatarCircle initials={initialsOf(employee.manager.name)} tone="primary" size="sm" />
                      <span>{employee.manager.name}</span>
                      <span className="text-[12px] font-normal text-on-surface-muted">{employee.manager.position}</span>
                    </span>
                  ) : (
                    <span className="text-on-surface-muted">—</span>
                  )}
                </Row>
                <Row label="Mulai bertugas">{formatDate(employee.start_date)}</Row>
              </dl>

              {employee.concurrent.length > 0 && (
                <div className="pt-3 border-t border-border flex flex-col gap-2.5">
                  <p className="text-[11px] sm:text-[12px] font-semibold uppercase tracking-wider text-on-surface-muted">Penempatan rangkap</p>
                  {employee.concurrent.map((pl) => (
                    <div key={pl.id} className="p-3 rounded-lg border border-border bg-surface-subtle flex items-center justify-between gap-3">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[14px] font-medium text-on-surface truncate">{pl.title}</span>
                        <span className="text-[12px] text-on-surface-muted truncate">{[pl.department, pl.branch].filter(Boolean).join(" - ")}</span>
                      </div>
                      <span className={`${BADGE} bg-info-soft text-on-info-soft shrink-0`}>Rangkap</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="py-8 flex flex-col items-center text-center gap-2.5">
              <span className="w-11 h-11 rounded-full bg-surface-muted text-on-surface-muted flex items-center justify-center">
                <UserX className="w-5 h-5" aria-hidden="true" />
              </span>
              <p className="text-[14px] font-medium text-on-surface">Akun belum terhubung ke data karyawan.</p>
              <p className="text-[12px] text-on-surface-muted max-w-85">Hubungi administrator jika akun ini seharusnya terhubung dengan profil karyawan.</p>
            </div>
          )}
        </section>
      </div>

      <div className="lg:col-span-5 flex flex-col gap-4 sm:gap-6">
        <section className={CARD}>
          <h2 className={CARD_TITLE}>Ringkasan Penilaian Saya</h2>
          <div className="grid grid-cols-2 gap-3">
            <StatCard href="/assessment" label="Karyawan yang dapat saya nilai" value={summary.assessable} />
            <StatCard href="/approval" label="Menunggu persetujuan saya" value={pendingCount} />
            <StatCard href="/assessment" label="Draft penilaian" value={summary.draft} />
            <StatCard href="/assessment" label="Perlu revisi" value={summary.rejected} warning />
          </div>
        </section>

        <section className={CARD}>
          <h2 className={CARD_TITLE}>Cakupan Penilaian</h2>
          <div className="w-full h-3 rounded-full bg-surface-muted overflow-hidden flex">
            {directPct > 0 && <div className="h-full bg-primary" style={{ width: `${directPct}%` }} />}
            {specialPct > 0 && <div className="h-full bg-accent" style={{ width: `${specialPct}%` }} />}
          </div>
          <div className="flex items-center justify-between gap-3 sm:gap-4 text-[13px] sm:text-[14px]">
            {[
              { label: "Atasan langsung", value: summary.direct, dot: "bg-primary" },
              { label: "Izin khusus", value: summary.special, dot: "bg-accent" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dot}`} />
                <span className="text-on-surface-subtle">
                  {item.label} <strong className="font-semibold text-on-surface tabular-nums">{item.value}</strong>
                </span>
              </div>
            ))}
          </div>
          <p className="text-[12px] text-on-surface-muted">Berdasarkan hierarki atasan dan izin menilai yang diberikan administrator.</p>
        </section>
      </div>
    </div>
  );
}

function AccessTabContent({ profile }: { profile: ApiProfile }) {
  // gabungkan izin dari role dan izin langsung, lengkap dengan asalnya
  const sources = new Map<string, string[]>();
  const add = (code: string, source: string) => sources.set(code, [...(sources.get(code) ?? []), source]);
  profile.roles.forEach((r) => r.permissions.forEach((p) => add(p, `Role: ${formatRoleLabel(r.name)}`)));
  profile.direct_permissions.forEach((p) => add(p, "Izin langsung"));

  const groups = new Map<string, string[]>();
  Array.from(sources.keys())
    .sort()
    .forEach((code) => {
      const label = getGroupLabel(splitPermissionName(code).group);
      groups.set(label, [...(groups.get(label) ?? []), code]);
    });

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {sources.size === 0 ? (
        <section className="bg-surface border border-border rounded-xl p-8 sm:p-12 card-shadow flex flex-col items-center text-center gap-3">
          <span className="w-12 h-12 rounded-full bg-surface-muted text-on-surface-subtle flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </span>
          <h2 className={CARD_TITLE}>Belum ada izin akses</h2>
          <p className="text-[14px] text-on-surface-muted max-w-105">Hubungi administrator untuk mengatur role dan izin akun.</p>
        </section>
      ) : (
        <>
          <div>
            <h2 className={CARD_TITLE}>Daftar Izin Akses Aktif</h2>
            <p className="text-[13px] text-on-surface-muted">
              {sources.size} izin akses efektif dari {profile.roles.length} role
              {profile.direct_permissions.length > 0 ? ` dan ${profile.direct_permissions.length} izin langsung` : ""}.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {Array.from(groups.entries()).map(([group, codes]) => (
              <section key={group} className="bg-surface border border-border rounded-xl p-4 sm:p-5 card-shadow flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
                  <h3 className="text-[14px] font-semibold text-on-surface">{group}</h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-semibold tabular-nums">{codes.length}</span>
                </div>
                <ul className="divide-y divide-border">
                  {codes.map((code) => (
                    <li key={code} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[13px] font-medium text-on-surface">{getPermissionDescription(code)}</span>
                        <span className="font-mono text-[11px] text-on-surface-muted truncate">{code}</span>
                      </div>
                      <div className="flex flex-wrap gap-1 shrink-0">
                        {(sources.get(code) ?? []).map((src) => (
                          <span key={src} className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${src === "Izin langsung" ? "bg-warning-soft text-on-warning-soft" : "bg-primary-soft text-on-primary-soft"}`}>
                            {src}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
      <div className="px-4 py-3 rounded-xl bg-info-soft text-on-info-soft flex items-center gap-2.5 text-[14px]">
        <Info className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
        <span>Hak akses diatur oleh administrator.</span>
      </div>
    </div>
  );
}

function PasswordInputField({ id, label, placeholder, value, error, disabled, onChange }: { id: string; label: string; placeholder: string; value: string; error?: string; disabled: boolean; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-medium text-on-surface">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={id === "current-pw" ? "current-password" : "new-password"}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className={`w-full h-10 pl-3 pr-10 rounded-lg border bg-surface text-[14px] text-on-surface transition-colors placeholder:text-on-surface-muted focus:outline-none focus:ring-2 disabled:bg-surface-subtle disabled:text-on-surface-muted disabled:cursor-not-allowed ${error ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border focus:border-primary focus:ring-primary/20"}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setShow((v) => !v)}
          aria-label={`${show ? "Sembunyikan" : "Tampilkan"} ${label.toLowerCase()}`}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-on-surface disabled:cursor-not-allowed"
        >
          {show ? <EyeOff className="w-4.5 h-4.5" aria-hidden="true" /> : <Eye className="w-4.5 h-4.5" aria-hidden="true" />}
        </button>
      </div>
      {error && <p className="text-[12px] font-medium text-danger">{error}</p>}
    </div>
  );
}

const EMPTY_FORM = { current: "", next: "", confirm: "" };
type PasswordErrors = Partial<Record<keyof typeof EMPTY_FORM, string>>;

function PasswordCard() {
  const { showToast } = usePerforma();
  const { changePassword } = useAccountActions();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const saving = changePassword.isPending;

  const rules = [
    { label: "Minimal 8 karakter", ok: form.next.length >= 8 },
    { label: "Huruf besar dan kecil", ok: /[a-z]/.test(form.next) && /[A-Z]/.test(form.next) },
    { label: "Mengandung angka", ok: /\d/.test(form.next) },
  ];
  const passed = rules.filter((r) => r.ok).length;
  const strength = passed === 3 ? { label: "Kuat", bar: "bg-success", text: "text-success" } : passed === 2 ? { label: "Sedang", bar: "bg-warning", text: "text-warning" } : { label: "Lemah", bar: "bg-danger", text: "text-danger" };

  const set = (key: keyof typeof EMPTY_FORM) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const reset = () => {
    setForm(EMPTY_FORM);
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const next: PasswordErrors = {};
    if (!form.current) next.current = "Kata sandi saat ini wajib diisi";
    if (!form.next) next.next = "Kata sandi baru wajib diisi";
    else if (passed < rules.length) next.next = "Kata sandi baru harus memenuhi semua syarat di bawah";
    if (!form.confirm) next.confirm = "Konfirmasi kata sandi wajib diisi";
    else if (form.next !== form.confirm) next.confirm = "Konfirmasi kata sandi tidak cocok";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    try {
      await changePassword.mutateAsync({ current_password: form.current, password: form.next, password_confirmation: form.confirm });
      reset();
      showToast("Kata sandi berhasil diubah. Perangkat lain harus login ulang.");
    } catch (err) {
      const server = err instanceof ApiError ? err.errors : undefined;
      if (server?.current_password) setErrors({ current: server.current_password[0] });
      else if (server?.password) setErrors({ next: server.password[0] });
      else showToast(errorMessage(err, "Gagal mengubah kata sandi."), "error");
    }
  };

  return (
    <section className="lg:col-span-6 w-full bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-4 sm:gap-5">
      <h2 className={CARD_TITLE}>Ganti Kata Sandi</h2>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <PasswordInputField id="current-pw" label="Kata sandi saat ini" placeholder="Masukkan kata sandi saat ini" value={form.current} error={errors.current} disabled={saving} onChange={set("current")} />
        <div className="flex flex-col gap-2">
          <PasswordInputField id="new-pw" label="Kata sandi baru" placeholder="Masukkan kata sandi baru" value={form.next} error={errors.next} disabled={saving} onChange={set("next")} />
          <div className="flex items-center gap-2 pt-1">
            <div className="flex-1 grid grid-cols-3 gap-1.5">
              {rules.map((r, i) => (
                <span key={r.label} className={`h-1.5 rounded-full transition-colors ${form.next && i < passed ? strength.bar : "bg-surface-muted"}`} />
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
        <PasswordInputField id="confirm-pw" label="Konfirmasi kata sandi baru" placeholder="Ulangi kata sandi baru" value={form.confirm} error={errors.confirm} disabled={saving} onChange={set("confirm")} />

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={reset}
            className="w-full sm:w-auto h-10 px-4 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-[14px] font-medium text-on-surface disabled:text-on-surface-muted disabled:cursor-not-allowed transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto h-10 px-4 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:cursor-wait"
          >
            {saving && <span className="w-4 h-4 rounded-full border-2 border-on-primary/30 border-t-on-primary animate-spin" aria-hidden="true" />}
            <span>{saving ? "Menyimpan..." : "Simpan Kata Sandi"}</span>
          </button>
        </div>
      </form>
    </section>
  );
}

function SessionRow({ session }: { session: ApiSession }) {
  const Icon = /Android|iPhone|iPad/.test(session.device) ? Smartphone : Laptop;
  return (
    <div className="py-3 sm:py-3.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4">
      <div className="flex items-start gap-3 min-w-0">
        <span className="w-9 h-9 rounded-lg bg-surface-muted text-on-surface-subtle flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-[14px] font-medium text-on-surface truncate">{session.device}</span>
          <span className="text-[12px] text-on-surface-muted">Masuk {formatDateTime(session.created_at)}</span>
        </div>
      </div>
      {session.is_current ? (
        <span className={`${SUCCESS} self-start shrink-0`}>Perangkat ini - aktif sekarang</span>
      ) : (
        <span className="text-[12px] text-on-surface-muted shrink-0">{session.last_used_at ? `Aktif ${formatDateTime(session.last_used_at)}` : "Belum dipakai"}</span>
      )}
    </div>
  );
}

function SecurityTabContent() {
  const { showToast } = usePerforma();
  const sessionsQ = useSessions(true);
  const { logoutOthers } = useAccountActions();
  const sessions = sessionsQ.data ?? [];

  const handleLogoutOthers = async () => {
    try {
      await logoutOthers.mutateAsync();
      showToast("Berhasil keluar dari semua perangkat lain.");
    } catch (err) {
      showToast(errorMessage(err, "Gagal mengakhiri sesi lain."), "error");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
      <PasswordCard />
      <section className="lg:col-span-6 w-full bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-3 sm:gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
          <h2 className={CARD_TITLE}>Sesi Login</h2>
          {sessions.some((s) => !s.is_current) && (
            <button type="button" disabled={logoutOthers.isPending} onClick={handleLogoutOthers} className="self-start sm:self-auto text-[13px] sm:text-[14px] font-medium text-danger hover:underline disabled:opacity-60">
              Keluar dari semua perangkat lain
            </button>
          )}
        </div>
        <div className="divide-y divide-border">
          {sessionsQ.isPending && <p className="py-3 text-[13px] text-on-surface-muted">Memuat data...</p>}
          {sessionsQ.error && <p className="py-3 text-[13px] text-danger">{errorMessage(sessionsQ.error)}</p>}
          {sessions.map((s) => (
            <SessionRow key={s.id} session={s} />
          ))}
        </div>
      </section>
    </div>
  );
}

function ProfileContent() {
  const { currentUser } = usePerforma();
  const profileQ = useProfile();
  const pendingQ = usePendingApprovals({ enabled: !!currentUser });
  const [activeTab, setActiveTab] = useState<ProfileTab>("profil");

  if (!currentUser) return null;

  const profile = profileQ.data;
  const employee = profile?.employee;
  const positionLine = employee ? [employee.position, employee.department, employee.branch, employee.company].filter(Boolean).join(" - ") : "";
  const verified = !!profile?.email_verified_at;

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-6 w-full">
      <section aria-label="Ringkasan profil" className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col md:flex-row md:flex-wrap md:items-start md:justify-between items-center text-center md:text-left gap-3 md:gap-6">
        <div className="flex flex-col md:flex-row items-center md:items-start gap-3 md:gap-5 min-w-0">
          <div className="w-16 h-16 md:w-18 md:h-18 rounded-full flex items-center justify-center shrink-0 text-[20px] md:text-[24px] font-semibold bg-primary-soft text-on-primary-soft">{currentUser.initials}</div>
          <div className="flex flex-col items-center md:items-start gap-1.5 md:gap-2 min-w-0">
            <div className="flex flex-col md:flex-row md:flex-wrap items-center gap-1.5 md:gap-3">
              <h1 className="text-[20px] leading-7 md:text-[24px] md:leading-8 font-semibold text-on-surface">{currentUser.name}</h1>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5 md:gap-2 text-[13px] md:text-[14px] text-on-surface-subtle">
                <span className="break-all">{currentUser.email}</span>
                {profile && (
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] md:text-[12px] font-medium shrink-0 ${verified ? "bg-success-soft text-on-success-soft" : "bg-warning-soft text-on-warning-soft"}`}>
                    {verified ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> : <Info className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{verified ? "Terverifikasi" : "Belum terverifikasi"}</span>
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5 md:gap-2">
              <RoleBadges roles={currentUser.roles} empty="Tanpa Role" />
              <span className={SUCCESS}>Aktif</span>
              {employee && <span className={NEUTRAL}>Karyawan</span>}
            </div>
            {positionLine && <p className="text-[13px] md:text-[14px] text-on-surface-subtle leading-5">{positionLine}</p>}
          </div>
        </div>
        <p className="text-[12px] text-on-surface-muted shrink-0">Terdaftar sejak {formatIsoTimestamp(profile?.created_at ?? undefined) || "—"}</p>
      </section>

      <div className="overflow-x-auto no-scrollbar sm:border-b sm:border-border" role="tablist" aria-label="Bagian profil">
        <div className="inline-flex min-w-full sm:min-w-0 bg-surface-muted sm:bg-transparent p-1 sm:p-0 rounded-lg sm:rounded-none gap-1 sm:gap-6">
          {TAB_ITEMS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex-1 sm:flex-none whitespace-nowrap px-4 py-2 sm:px-0 sm:pt-0 sm:pb-3 rounded-md sm:rounded-none text-[13px] sm:text-[14px] transition-colors ${selected ? "bg-surface sm:bg-transparent card-shadow sm:shadow-none font-semibold text-on-surface sm:text-primary" : "font-medium text-on-surface-muted hover:text-on-surface"}`}
              >
                {tab.label}
                {selected && <motion.span layoutId="profil-tab-underline" className="hidden sm:block absolute left-0 right-0 -bottom-px h-0.5 bg-primary rounded-full" />}
              </button>
            );
          })}
        </div>
      </div>

      {profileQ.error && (
        <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
          Gagal memuat profil: {errorMessage(profileQ.error)}
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div key={activeTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16, ease: "easeOut" }}>
          {activeTab === "keamanan" ? (
            <SecurityTabContent />
          ) : !profile ? (
            profileQ.isPending && <p className="text-[14px] text-on-surface-muted">Memuat data...</p>
          ) : activeTab === "profil" ? (
            <ProfileTabContent profile={profile} pendingCount={(pendingQ.data ?? NO_ASSESSMENTS).length} />
          ) : (
            <AccessTabContent profile={profile} />
          )}
        </motion.div>
      </AnimatePresence>
    </main>
  );
}

export default function ProfilPage() {
  return (
    <AppShell breadcrumbs={[{ label: "Akun" }, { label: "Profil Saya" }]}>
      <ProfileContent />
    </AppShell>
  );
}
