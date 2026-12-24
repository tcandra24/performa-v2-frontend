"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, Info, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { usePerforma } from "@/context/PerformaContext";
import { usePermissions, useRoleActions, useRoles, useUsers } from "@/hooks/use-users";
import type { AccessPermission, AppRole, SystemUser } from "@/lib/api/users";
import { errorMessage } from "@/lib/errors";
import { getGroupLabel, getPermissionDescription, groupPermissions, isLockedPermission, ROLE_BADGE_CLASS, splitPermissionName } from "@/lib/permissions";

const NO_ROLES: AppRole[] = [];
const NO_USERS: SystemUser[] = [];
const NO_PERMISSIONS: AccessPermission[] = [];
const CHECKBOX = "h-4 w-4 rounded border-border-strong text-primary focus:ring-primary cursor-pointer disabled:cursor-not-allowed";

const groupChipClass = (group: string) => {
  if (group === "kpi") return "bg-primary-soft text-on-primary-soft";
  if (group === "org") return "bg-info-soft text-on-info-soft";
  if (group === "master") return "bg-surface text-on-surface-subtle border border-border";
  return "bg-warning-soft text-on-warning-soft";
};

function SelectAllCheckbox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate: boolean; onChange: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return <input ref={ref} type="checkbox" checked={checked} onChange={onChange} aria-label={label} className={CHECKBOX} />;
}

function PermissionName({ name }: { name: string }) {
  const { group, action } = splitPermissionName(name);
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-mono text-[14px] leading-5">
        {action && <span className="text-on-surface-muted">{group}.</span>}
        <strong className="font-semibold text-on-surface">{action || name}</strong>
      </span>
      <span className="text-[12px] text-on-surface-muted leading-4">{getPermissionDescription(name)}</span>
    </div>
  );
}

export default function MatriksHakAksesPage() {
  const { showToast, can } = usePerforma();
  const canManage = can("role.manage");
  const rolesQ = useRoles();
  const usersQ = useUsers();
  const permissionsQ = usePermissions();
  const { update } = useRoleActions();

  const roles = rolesQ.data ?? NO_ROLES;
  const users = usersQ.data ?? NO_USERS;
  const accessPermissions = permissionsQ.data ?? NO_PERMISSIONS;
  const loadError = rolesQ.error ?? permissionsQ.error ?? usersQ.error;

  const [search, setSearch] = useState("");
  /** kunci "roleId|izin" -> nilai baru; hanya berisi yang berbeda dari data server */
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  const grouped = useMemo(() => groupPermissions(accessPermissions, search), [accessPermissions, search]);
  const visibleNames = grouped.flatMap(([, items]) => items.map((i) => i.name));
  const groupCount = new Set(accessPermissions.map((p) => splitPermissionName(p.name).group)).size;
  const emptyMessage = permissionsQ.isPending || rolesQ.isPending ? "Memuat data..." : "Tidak ada izin akses yang cocok dengan pencarian.";

  const base = (role: AppRole, perm: string) => role.permissionNames.includes(perm);
  const isChecked = (role: AppRole, perm: string) => pending[`${role.id}|${perm}`] ?? base(role, perm);
  const isChanged = (role: AppRole, perm: string) => isChecked(role, perm) !== base(role, perm);
  const userCount = (role: AppRole) => users.filter((u) => u.roles.includes(role.name)).length;
  const changedRoles = roles.filter((r) => accessPermissions.some((p) => isChanged(r, p.name)));
  const diffCount = roles.reduce((n, r) => n + accessPermissions.filter((p) => isChanged(r, p.name)).length, 0);

  const setCells = (role: AppRole, perms: string[], value: boolean) =>
    canManage &&
    setPending((prev) => {
      const next = { ...prev };
      perms.forEach((perm) => {
        if (isLockedPermission(role.name, perm)) return;
        const key = `${role.id}|${perm}`;
        if (value === base(role, perm)) delete next[key];
        else next[key] = value;
      });
      return next;
    });

  const roleState = (role: AppRole) => {
    const count = visibleNames.filter((p) => isChecked(role, p)).length;
    const all = visibleNames.length > 0 && count === visibleNames.length;
    return { count, all, some: count > 0 && !all };
  };
  const toggleAll = (role: AppRole) => setCells(role, visibleNames, !roleState(role).all);

  const handleSave = async () => {
    setSaving(true);
    try {
      // satu per satu; yang sudah tersimpan hilang dari daftar perubahan setelah data disegarkan
      for (const role of changedRoles) {
        await update.mutateAsync({
          id: role.id,
          input: { name: role.name, permissionNames: accessPermissions.map((p) => p.name).filter((p) => isChecked(role, p)) },
        });
      }
      setPending({});
      showToast("Matriks hak akses berhasil disimpan.");
    } catch (err) {
      showToast(errorMessage(err, "Gagal menyimpan matriks."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell breadcrumbs={[{ label: "Pengaturan" }, { label: "Role", href: "/setting/roles" }, { label: "Matriks Hak Akses" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full pb-28">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-tight text-on-surface leading-8">Matriks Hak Akses</h1>
            <p className="text-[14px] text-on-surface-muted leading-5">Lihat dan atur izin tiap role dalam satu tampilan</p>
          </div>
          <Link
            href="/setting/roles"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border border-border-strong bg-surface hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors shrink-0"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
            <span>Kembali ke Role</span>
          </Link>
        </header>

        {loadError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {errorMessage(loadError)}
          </div>
        )}

        <section className="bg-surface border border-border rounded-xl p-3.5 sm:p-4 card-shadow flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4">
          <div className="relative w-full lg:w-80">
            <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari izin"
              aria-label="Cari izin"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2" aria-label="Keterangan matriks">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-primary-soft border border-primary flex items-center justify-center shrink-0">
                <Check className="w-3.5 h-3.5 text-primary" />
              </span>
              <span className="text-[12px] font-medium text-on-surface-subtle">Izin diberikan</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-surface border border-border-strong shrink-0" />
              <span className="text-[12px] font-medium text-on-surface-subtle">Tidak diberikan</span>
            </div>
            <div className="flex items-center gap-1.5 text-on-surface-muted">
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-[12px]">Centang header role untuk pilih semua</span>
            </div>
          </div>
        </section>

        <section className="hidden md:block bg-surface border border-border rounded-xl card-shadow overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th scope="col" className="px-5 py-4 min-w-[300px] align-bottom sticky left-0 bg-surface-subtle z-10">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[12px] font-semibold text-on-surface">Izin Akses</span>
                      <span className="text-[12px] font-normal text-on-surface-muted tabular-nums">
                        {accessPermissions.length} izin dalam {groupCount} grup
                      </span>
                    </div>
                  </th>
                  {roles.map((role) => {
                    const state = roleState(role);
                    return (
                      <th key={role.id} scope="col" className="px-4 py-4 min-w-[144px] text-center border-l border-border align-bottom">
                        <div className="flex flex-col items-center gap-1.5">
                          <span className={`inline-flex px-3 py-0.5 rounded-full text-[13px] font-semibold whitespace-nowrap ${ROLE_BADGE_CLASS[role.tone]}`}>{role.name}</span>
                          <span className="text-[12px] font-normal text-on-surface-muted tabular-nums whitespace-nowrap">{userCount(role)} pengguna</span>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer pt-0.5">
                            <SelectAllCheckbox checked={state.all} indeterminate={state.some} onChange={() => toggleAll(role)} label={`Pilih semua izin untuk ${role.name}`} />
                            <span className="text-[11px] font-semibold text-on-surface-subtle">Semua</span>
                          </label>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {grouped.length === 0 ? (
                  <tr>
                    <td colSpan={roles.length + 1} className="px-5 py-12 text-center text-[14px] text-on-surface-muted">
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  grouped.map(([group, items]) => (
                    <React.Fragment key={group}>
                      <tr className="bg-surface-muted border-y border-border">
                        <td colSpan={roles.length + 1} className="px-5 py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide ${groupChipClass(group)}`}>{group}</span>
                              <span className="text-[14px] font-semibold text-on-surface">{getGroupLabel(group)}</span>
                            </div>
                            <span className="text-[12px] text-on-surface-muted tabular-nums">{items.length} izin</span>
                          </div>
                        </td>
                      </tr>
                      {items.map((perm) => (
                        <tr key={perm.id} className="hover:bg-surface-subtle/70 transition-colors">
                          <td className="px-5 py-3.5 sticky left-0 bg-surface z-[1]">
                            <PermissionName name={perm.name} />
                          </td>
                          {roles.map((role) => (
                            <td key={role.id} className={`p-0 border-l border-border transition-colors relative ${isChecked(role, perm.name) ? "bg-primary-soft hover:bg-primary-soft/80" : "bg-surface hover:bg-surface-subtle"}`}>
                              {isChanged(role, perm.name) && <span aria-hidden="true" title="Belum disimpan" className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-warning" />}
                              <label className="flex items-center justify-center w-full h-full min-h-[60px] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isChecked(role, perm.name)}
                                  disabled={!canManage || saving || isLockedPermission(role.name, perm.name)}
                                  onChange={() => setCells(role, [perm.name], !isChecked(role, perm.name))}
                                  aria-label={`${perm.name} untuk ${role.name}`}
                                  className={CHECKBOX}
                                />
                              </label>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="md:hidden flex flex-col gap-4">
          <div className="bg-surface border border-border rounded-xl p-3.5 card-shadow flex flex-col gap-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-muted">Pilih semua izin per role</span>
            <div className="flex flex-wrap gap-2">
              {roles.map((role) => {
                const state = roleState(role);
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => toggleAll(role)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] font-medium transition-colors ${state.all ? "border-primary bg-primary-soft text-on-primary-soft" : "border-border bg-surface text-on-surface-subtle hover:bg-surface-subtle"}`}
                  >
                    {state.all && <Check className="w-3.5 h-3.5" />}
                    <span>{role.name}</span>
                    <span className="text-[11px] opacity-75 tabular-nums">
                      ({state.count}/{visibleNames.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {grouped.length === 0 ? (
            <div className="bg-surface border border-border rounded-xl p-8 text-center text-[14px] text-on-surface-muted card-shadow">{emptyMessage}</div>
          ) : (
            grouped.map(([group, items]) => (
              <div key={group} className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
                <div className="px-4 py-2.5 bg-surface-muted border-b border-border flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${groupChipClass(group)}`}>{group}</span>
                    <span className="text-[13px] font-semibold text-on-surface">{getGroupLabel(group)}</span>
                  </div>
                  <span className="text-[12px] text-on-surface-muted tabular-nums">{items.length} izin</span>
                </div>
                <div className="divide-y divide-border">
                  {items.map((perm) => (
                    <div key={perm.id} className="p-4 flex flex-col gap-3">
                      <PermissionName name={perm.name} />
                      <div className="grid grid-cols-2 gap-2">
                        {roles.map((role) => (
                          <label
                            key={role.id}
                            className={`relative flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${isChecked(role, perm.name) ? "bg-primary-soft border-primary text-on-primary-soft" : "bg-surface border-border text-on-surface-subtle"}`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked(role, perm.name)}
                              disabled={!canManage || saving || isLockedPermission(role.name, perm.name)}
                              onChange={() => setCells(role, [perm.name], !isChecked(role, perm.name))}
                              className={`${CHECKBOX} shrink-0`}
                            />
                            <span className="text-[12px] font-medium truncate">{role.name}</span>
                            {isChanged(role, perm.name) && <span aria-hidden="true" className="ml-auto w-1.5 h-1.5 rounded-full bg-warning shrink-0" />}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>

        <AnimatePresence>
          {diffCount > 0 && (
            <motion.div
              role="region"
              aria-label="Perubahan belum disimpan"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="sticky bottom-4 z-30 bg-surface border border-border-strong rounded-xl px-4 sm:px-5 py-3.5 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-warning shrink-0" aria-hidden="true" />
                <span className="text-[14px] font-semibold text-on-surface tabular-nums">{diffCount} perubahan belum disimpan</span>
              </div>
              <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setPending({})}
                  className="flex-1 sm:flex-none px-4 py-2 rounded-lg border border-border-strong bg-surface hover:bg-surface-subtle text-[14px] font-medium text-on-surface transition-colors disabled:opacity-60"
                >
                  Batalkan
                </button>
                <button type="button" disabled={saving} onClick={handleSave} className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-[14px] font-medium text-on-primary transition-colors disabled:opacity-60">
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </AppShell>
  );
}
