"use client";

import { Can } from "@/components/Can";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Grid3X3, MoreVertical, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FloatingMenu } from "@/components/FloatingMenu";
import { RightDrawer } from "@/components/RightDrawer";
import { usePerforma } from "@/context/PerformaContext";
import { usePermissions, useRoleActions, useRoles, useUsers } from "@/hooks/use-users";
import { ApiError } from "@/lib/api";
import type { AccessPermission, AppRole, SystemUser } from "@/lib/api/users";
import { errorMessage } from "@/lib/errors";
import { getPermissionDescription, groupPermissions, isLockedPermission, PROTECTED_ROLE, ROLE_BADGE_CLASS, ROLE_BAR_CLASS } from "@/lib/permissions";

const NO_ROLES: AppRole[] = [];
const NO_USERS: SystemUser[] = [];
const NO_PERMISSIONS: AccessPermission[] = [];

const HEADERS = ["Role", "Guard", "Jumlah izin", "Jumlah pengguna", "Dibuat"];
const TH = "px-5 py-3.5 text-[12px] font-medium text-on-surface-muted whitespace-nowrap";
const MENU_ITEM = "w-full px-3.5 py-2 text-left text-[13px] font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed";
const ICON_BUTTON = "inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface disabled:opacity-45 disabled:cursor-not-allowed";
const BUTTON_PLAIN = "px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-[14px] font-medium text-on-surface transition-colors";
const MOBILE_LABEL = "text-[11px] font-medium uppercase tracking-wide text-on-surface-muted";
const EMPTY_TEXT = "text-center text-[14px] text-on-surface-muted";

function GroupCheckbox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate: boolean; onChange: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return <input ref={ref} type="checkbox" checked={checked} onChange={onChange} onClick={(e) => e.stopPropagation()} aria-label={label} className="rounded border-border text-primary focus:ring-primary/30 cursor-pointer" />;
}

function UserStack({ users }: { users: SystemUser[] }) {
  if (users.length === 0) return <span className="text-[13px] text-on-surface-muted tabular-nums">0 pengguna</span>;
  const extra = users.length - 3;
  const circle = "w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold border-2 border-surface shrink-0";
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex -space-x-2">
        {users.slice(0, 3).map((u) => (
          <span key={u.id} title={u.name} className={`${circle} bg-primary-soft text-on-primary-soft`}>
            {u.initials}
          </span>
        ))}
        {extra > 0 && <span className={`${circle} bg-surface-muted text-on-surface-subtle tabular-nums`}>+{extra}</span>}
      </div>
      <span className="text-[14px] text-on-surface tabular-nums whitespace-nowrap">{users.length} pengguna</span>
    </div>
  );
}

export default function RolePage() {
  const { showToast } = usePerforma();
  const rolesQ = useRoles();
  const usersQ = useUsers();
  const permissionsQ = usePermissions();
  const { create, update, remove } = useRoleActions();

  const roles = rolesQ.data ?? NO_ROLES;
  const users = usersQ.data ?? NO_USERS;
  const accessPermissions = permissionsQ.data ?? NO_PERMISSIONS;
  const saving = create.isPending || update.isPending;
  const loadError = rolesQ.error ?? permissionsQ.error ?? usersQ.error;

  const [search, setSearch] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit" | null>(null);
  const [editingRole, setEditingRole] = useState<AppRole | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleError, setRoleError] = useState<string | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [permSearch, setPermSearch] = useState("");
  const [deletingRole, setDeletingRole] = useState<AppRole | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDeletingRole(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roles.filter((r) => r.name.toLowerCase().includes(q));
  }, [roles, search]);
  const groupedPermissions = useMemo(() => groupPermissions(accessPermissions, permSearch), [accessPermissions, permSearch]);

  const usersOf = (name: string) => users.filter((u) => u.roles.includes(name));
  const totalPerms = Math.max(1, accessPermissions.length);
  const percent = (role: AppRole) => Math.min(100, Math.round((role.permissionNames.length / totalPerms) * 100));
  const locked = (perm: string) => isLockedPermission(editingRole?.name ?? "", perm);
  const editingUserCount = editingRole ? usersOf(editingRole.name).length : 0;
  const deletingUserCount = deletingRole ? usersOf(deletingRole.name).length : 0;
  const emptyMessage = rolesQ.isPending ? "Memuat data..." : "Tidak ada role yang cocok dengan pencarian.";

  const openDrawer = (role: AppRole | null) => {
    setOpenMenuId(null);
    setEditingRole(role);
    setRoleName(role?.name ?? "");
    setRoleError(null);
    setSelectedPerms(role ? [...role.permissionNames] : []);
    setPermSearch("");
    setDrawerMode(role ? "edit" : "create");
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setEditingRole(null);
    setRoleError(null);
  };

  const togglePerm = (name: string) => setSelectedPerms((prev) => (prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]));

  const toggleGroup = (items: AccessPermission[]) => {
    const names = items.map((i) => i.name);
    const all = names.every((n) => selectedPerms.includes(n));
    setSelectedPerms((prev) => (all ? prev.filter((p) => !names.includes(p) || locked(p)) : Array.from(new Set([...prev, ...names]))));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    // nama lama dikirim apa adanya; hanya nama baru yang diubah ke huruf kecil dan diperiksa
    const unchanged = roleName === editingRole?.name;
    const name = unchanged ? roleName : roleName.trim().toLowerCase();
    if (!name) return setRoleError("Nama role wajib diisi.");
    if (!unchanged && !/^[a-z0-9._-]+$/.test(name)) return setRoleError("Gunakan huruf kecil, angka, titik, strip, atau garis bawah tanpa spasi.");

    const input = { name, permissionNames: selectedPerms };
    try {
      if (editingRole) await update.mutateAsync({ id: editingRole.id, input });
      else await create.mutateAsync(input);
      showToast(`Role "${name}" berhasil disimpan.`);
      closeDrawer();
    } catch (err) {
      setRoleError((err instanceof ApiError && err.errors?.name?.[0]) || errorMessage(err, "Gagal menyimpan role."));
    }
  };

  const handleConfirmDelete = async () => {
    const role = deletingRole;
    if (!role) return;
    setDeletingRole(null);
    try {
      await remove.mutateAsync(role.id);
      showToast(`Role "${role.name}" telah dihapus.`);
    } catch (err) {
      showToast(errorMessage(err, "Role tidak bisa dihapus."), "error");
    }
  };

  const rowTone = (id: string) => (deletingRole?.id === id ? "bg-danger-soft/30" : editingRole?.id === id ? "bg-primary-soft/40" : "");

  return (
    <AppShell breadcrumbs={[{ label: "Pengaturan" }, { label: "Role" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-tight text-on-surface leading-8">Role</h1>
            <p className="text-[14px] text-on-surface-muted leading-5">Kelompok hak akses yang diberikan ke pengguna</p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
            <Link
              href="/setting/roles/matrix"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border border-border-strong bg-surface hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors shrink-0"
            >
              <Grid3X3 className="w-4.5 h-4.5 text-on-surface-subtle" />
              <span>Matriks Hak Akses</span>
            </Link>
            <Can permission="role.manage">
              <button
                type="button"
                onClick={() => openDrawer(null)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors shrink-0"
              >
                <Plus className="w-4.5 h-4.5" />
                <span>Role Baru</span>
              </button>
            </Can>
          </div>
        </header>

        {loadError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {errorMessage(loadError)}
          </div>
        )}

        <section className="bg-surface border border-border rounded-xl p-3.5 sm:p-4 card-shadow flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari role"
              aria-label="Cari role"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          <span className="text-[12px] font-medium text-on-surface-muted tabular-nums">{filteredRoles.length} role</span>
        </section>

        <section className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
          <div className="hidden md:block w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  {HEADERS.map((h) => (
                    <th key={h} scope="col" className={TH}>
                      {h}
                    </th>
                  ))}
                  <th scope="col" className={`${TH} text-right`}>
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRoles.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={`px-5 py-12 ${EMPTY_TEXT}`}>
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  filteredRoles.map((role) => (
                    <tr key={role.id} className={`transition-colors hover:bg-surface-subtle ${rowTone(role.id)}`}>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex px-3 py-1 rounded-full text-[13px] font-semibold ${ROLE_BADGE_CLASS[role.tone]}`}>{role.name}</span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="inline-flex px-2 py-0.5 rounded bg-surface-muted text-on-surface-subtle font-mono text-[12px] font-medium">{role.guard}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-col gap-1.5 w-36">
                          <span className="text-[12px] font-medium text-on-surface tabular-nums">{role.permissionNames.length} izin</span>
                          <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                            <div className={`h-full rounded-full transition-all ${ROLE_BAR_CLASS[role.tone]}`} style={{ width: `${percent(role)}%` }} />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <UserStack users={usersOf(role.name)} />
                      </td>
                      <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle tabular-nums whitespace-nowrap">{role.createdAt || "—"}</td>
                      <td className="px-5 py-3.5 text-right">
                        <Can permission="role.manage">
                          <button
                            type="button"
                            onClick={(e) => {
                              setMenuAnchor(e.currentTarget);
                              setOpenMenuId(openMenuId === role.id ? null : role.id);
                            }}
                            aria-label={`Menu aksi ${role.name}`}
                            aria-expanded={openMenuId === role.id}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors"
                          >
                            <MoreVertical className="w-4.5 h-4.5" />
                          </button>
                        </Can>
                        {openMenuId === role.id && (
                          <FloatingMenu anchor={menuAnchor} onClose={() => setOpenMenuId(null)}>
                            <button type="button" role="menuitem" onClick={() => openDrawer(role)} className={`${MENU_ITEM} text-on-surface hover:bg-surface-subtle`}>
                              <Pencil className="w-4 h-4 text-on-surface-muted" />
                              <span>Ubah</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              disabled={role.name === PROTECTED_ROLE}
                              title={role.name === PROTECTED_ROLE ? "Role admin tidak bisa dihapus" : undefined}
                              onClick={() => {
                                setOpenMenuId(null);
                                setDeletingRole(role);
                              }}
                              className={`${MENU_ITEM} text-danger hover:bg-danger-soft/50`}
                            >
                              <Trash2 className="w-4 h-4" />
                              <span>Hapus</span>
                            </button>
                          </FloatingMenu>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-border">
            {filteredRoles.length === 0 ? (
              <div className={`px-4 py-10 ${EMPTY_TEXT}`}>{emptyMessage}</div>
            ) : (
              filteredRoles.map((role) => (
                <article key={role.id} className={`p-4 flex flex-col gap-3 transition-colors ${rowTone(role.id)}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <span className={`inline-flex w-fit px-3 py-1 rounded-full text-[13px] font-semibold ${ROLE_BADGE_CLASS[role.tone]}`}>{role.name}</span>
                      <span className="text-[12px] text-on-surface-muted tabular-nums">
                        {role.guard} • {role.createdAt || "—"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Can permission="role.manage">
                        <button type="button" onClick={() => openDrawer(role)} aria-label={`Ubah ${role.name}`} className={`${ICON_BUTTON} text-on-surface-subtle hover:text-primary`}>
                          <Pencil className="w-4 h-4" />
                        </button>
                      </Can>
                      <Can permission="role.manage">
                        <button type="button" disabled={role.name === PROTECTED_ROLE} onClick={() => setDeletingRole(role)} aria-label={`Hapus ${role.name}`} className={`${ICON_BUTTON} text-danger hover:bg-danger-soft/50`}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </Can>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="flex flex-col gap-1.5">
                      <span className={MOBILE_LABEL}>Jumlah izin</span>
                      <span className="text-[13px] font-medium text-on-surface tabular-nums">{role.permissionNames.length} izin</span>
                      <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                        <div className={`h-full rounded-full ${ROLE_BAR_CLASS[role.tone]}`} style={{ width: `${percent(role)}%` }} />
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <span className={MOBILE_LABEL}>Jumlah pengguna</span>
                      <UserStack users={usersOf(role.name)} />
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </main>

      <RightDrawer
        open={drawerMode !== null}
        onClose={closeDrawer}
        widthClass="w-[720px]"
        title={editingRole ? `Ubah Role: ${editingRole.name}` : "Role Baru"}
        description={editingRole ? "Perbarui nama role dan izin akses yang dimilikinya." : "Tentukan nama role dan izin yang dimilikinya."}
        footer={
          <>
            <button type="button" onClick={closeDrawer} className={BUTTON_PLAIN}>
              Batal
            </button>
            <button type="submit" form="role-form" disabled={saving} className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-[14px] font-medium text-on-primary transition-colors disabled:opacity-60">
              {saving ? "Menyimpan..." : "Simpan Role"}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          {editingRole && editingUserCount > 0 && (
            <div className="rounded-lg border border-warning/30 bg-warning-soft p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-4.5 h-4.5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-[12px] font-medium leading-5 text-on-warning-soft">Mengubah izin role ini berlaku untuk {editingUserCount} pengguna.</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6 items-start">
            <form id="role-form" noValidate onSubmit={handleSubmit} className="md:col-span-2 flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 flex flex-col gap-1.5">
                  <label htmlFor="role-name" className="text-[13px] font-medium text-on-surface">
                    Nama role{" "}
                    <span className="text-danger" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id="role-name"
                    type="text"
                    value={roleName}
                    readOnly={editingRole?.name === PROTECTED_ROLE}
                    onChange={(e) => {
                      setRoleName(e.target.value);
                      setRoleError(null);
                    }}
                    aria-invalid={Boolean(roleError)}
                    placeholder="mis. penilai"
                    className={`w-full h-10 px-3 rounded-lg border bg-surface read-only:bg-surface-muted text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${roleError ? "border-danger focus:ring-danger/20" : "border-border focus:ring-primary/20 focus:border-primary"}`}
                  />
                  {roleError && <span className="text-[12px] text-danger">{roleError}</span>}
                  <span className="text-[12px] text-on-surface-muted">huruf kecil tanpa spasi, mis. penilai</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="role-guard" className="text-[13px] font-medium text-on-surface">
                    Guard
                  </label>
                  <input id="role-guard" type="text" readOnly value={editingRole?.guard ?? "web"} className="w-full h-10 px-3 rounded-lg border border-border bg-surface-muted font-mono text-[14px] text-on-surface-muted cursor-not-allowed" />
                </div>
              </div>

              <section className="flex flex-col gap-3 pt-4 border-t border-border">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-on-surface">Izin akses</h3>
                  <span className="text-[12px] font-medium text-on-surface-muted tabular-nums">
                    {selectedPerms.length} dari {accessPermissions.length} izin dipilih
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      type="search"
                      value={permSearch}
                      onChange={(e) => setPermSearch(e.target.value)}
                      placeholder="Cari izin"
                      aria-label="Cari izin"
                      className="w-full h-9 pl-8 pr-3 rounded-lg border border-border bg-surface text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setSelectedPerms(accessPermissions.map((p) => p.name))} className="text-[12px] font-medium text-primary hover:underline">
                      Pilih semua
                    </button>
                    <button type="button" onClick={() => setSelectedPerms((prev) => prev.filter(locked))} className="text-[12px] font-medium text-on-surface-muted hover:text-on-surface">
                      Kosongkan
                    </button>
                  </div>
                </div>

                {groupedPermissions.length === 0 ? (
                  <div className="rounded-lg border border-border bg-surface-subtle p-4 text-[13px] text-on-surface-muted text-center">Tidak ada izin akses yang cocok.</div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {groupedPermissions.map(([group, items]) => {
                      const count = items.filter((i) => selectedPerms.includes(i.name)).length;
                      return (
                        <details key={group} open className="rounded-xl border border-border bg-surface overflow-hidden">
                          <summary className="px-4 py-2.5 bg-surface-subtle border-b border-border flex items-center justify-between cursor-pointer list-none">
                            <span className="flex items-center gap-2.5">
                              <GroupCheckbox label={`Pilih grup ${group}`} checked={count === items.length} indeterminate={count > 0 && count < items.length} onChange={() => toggleGroup(items)} />
                              <span className="text-[14px] font-semibold text-on-surface">{group}</span>
                            </span>
                            <span className="text-[11px] font-semibold text-on-surface-muted tabular-nums">
                              {count} / {items.length}
                            </span>
                          </summary>
                          <div className="divide-y divide-border">
                            {items.map((perm) => (
                              <label key={perm.id} className="px-4 py-2.5 flex items-start gap-3 hover:bg-surface-subtle cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={selectedPerms.includes(perm.name)}
                                  disabled={locked(perm.name)}
                                  onChange={() => togglePerm(perm.name)}
                                  className="mt-0.5 rounded border-border text-primary focus:ring-primary/30 cursor-pointer disabled:cursor-not-allowed"
                                />
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[13px] font-medium font-mono text-on-surface">{perm.name}</span>
                                  <span className="text-[12px] text-on-surface-muted">{getPermissionDescription(perm.name)}</span>
                                </div>
                              </label>
                            ))}
                          </div>
                        </details>
                      );
                    })}
                  </div>
                )}
              </section>
            </form>

            <aside className="bg-surface-subtle border border-border rounded-xl p-4 flex flex-col gap-3 md:sticky md:top-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-on-surface">Ringkasan</h3>
                <span className="px-2 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[11px] font-semibold tabular-nums">{selectedPerms.length} izin</span>
              </div>
              <p className="text-[12px] text-on-surface-muted">Izin yang aktif pada role ini:</p>
              {selectedPerms.length === 0 ? (
                <p className="text-[12px] text-on-surface-muted italic">Belum ada izin dipilih.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedPerms.map((p) => (
                    <span key={p} className="px-2.5 py-1 rounded-md bg-surface border border-border text-[12px] font-medium font-mono text-on-surface">
                      {p}
                    </span>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </div>
      </RightDrawer>

      <AnimatePresence>
        {deletingRole && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onClick={() => setDeletingRole(null)} className="fixed inset-0 bg-on-surface/40" aria-hidden="true" />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-role-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="relative z-10 w-full max-w-[440px] bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-5"
            >
              <div className="flex items-start gap-4">
                <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${deletingUserCount > 0 ? "bg-warning-soft text-warning" : "bg-danger-soft text-danger"}`}>
                  <AlertTriangle className="w-5 h-5" />
                </span>
                <div className="flex flex-col gap-1.5 min-w-0">
                  <h2 id="delete-role-title" className="text-[16px] font-semibold text-on-surface leading-6">
                    Hapus role?
                  </h2>
                  <p className="text-[14px] text-on-surface-subtle leading-5">
                    {deletingUserCount > 0 ? `${deletingUserCount} pengguna masih memakai role ini. Lepaskan role dari pengguna terlebih dahulu.` : "Role ini belum dipakai oleh pengguna mana pun dan akan dihapus permanen."}
                  </p>
                </div>
              </div>
              <footer className="flex items-center justify-end gap-2.5 pt-1">
                <button type="button" onClick={() => setDeletingRole(null)} className={BUTTON_PLAIN}>
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deletingUserCount > 0}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-lg bg-danger hover:bg-danger/90 text-[14px] font-medium text-on-danger transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Hapus
                </button>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
