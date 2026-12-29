"use client";

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Copy, KeyRound } from "lucide-react";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";

const BUTTON_PLAIN = "px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-[14px] font-medium text-on-surface disabled:opacity-60";
const BUTTON_PRIMARY = "px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-[14px] font-medium text-on-primary disabled:opacity-60";

/** Konfirmasi reset, lalu tampilkan kata sandi sementara satu kali. Tidak disimpan di cache. */
export function ResetPasswordDialog({ user, onClose }: { user: { id: string; name: string; email: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const [password, setPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const reset = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ data: { password: string } }>(`/setting/users/${user.id}/reset-password`, { method: "POST" });
      setPassword(res.data.password);
      qc.invalidateQueries({ queryKey: ["setting"] });
    } catch (err) {
      setError(errorMessage(err, "Gagal mereset kata sandi."));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password ?? "");
      setCopied(true);
    } catch {
      setError("Tidak bisa menyalin otomatis. Salin secara manual.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* setelah kata sandi tampil, klik di luar tidak menutup agar tidak hilang tanpa sengaja */}
      <div className="fixed inset-0 bg-on-surface/40" aria-hidden="true" onClick={password || busy ? undefined : onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="reset-title" className="relative z-10 w-full max-w-[440px] bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-4">
        <div className="flex items-start gap-4">
          <span className="w-10 h-10 rounded-full bg-warning-soft text-warning flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </span>
          <div className="flex flex-col gap-1.5 min-w-0">
            <h2 id="reset-title" className="text-[16px] font-semibold text-on-surface">
              {password ? "Kata sandi sementara" : "Reset kata sandi?"}
            </h2>
            <p className="text-[14px] text-on-surface-subtle leading-5">
              {password ? "Berikan langsung kepada pengguna. Kata sandi ini tidak bisa ditampilkan lagi." : "Semua sesi pengguna ini akan diakhiri, dan ia wajib mengganti kata sandi saat login."}
            </p>
            <p className="text-[12px] text-on-surface-muted break-all">
              {user.name} ({user.email})
            </p>
          </div>
        </div>

        {password && (
          <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-subtle p-3">
            <code className="flex-1 font-mono text-[16px] tracking-wide text-on-surface break-all select-all">{password}</code>
            <button type="button" onClick={copy} className={`${BUTTON_PLAIN} inline-flex items-center gap-1.5`}>
              {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
              {copied ? "Tersalin" : "Salin"}
            </button>
          </div>
        )}
        {error && <p className="text-[13px] text-danger">{error}</p>}

        <footer className="flex justify-end gap-2.5">
          {password ? (
            <button type="button" onClick={onClose} className={BUTTON_PRIMARY}>
              Selesai
            </button>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={onClose} className={BUTTON_PLAIN}>
                Batal
              </button>
              <button type="button" disabled={busy} onClick={reset} className={BUTTON_PRIMARY}>
                {busy ? "Memproses..." : "Reset"}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
