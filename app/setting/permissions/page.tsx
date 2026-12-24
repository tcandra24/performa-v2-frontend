"use client";

import { Can } from "@/components/Can";
import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Info, MoreVertical, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FloatingMenu } from "@/components/FloatingMenu";
import { RightDrawer } from "@/components/RightDrawer";
import { usePerforma } from "@/context/PerformaContext";
import { usePermissionActions, usePermissions, useRoles } from "@/hooks/use-users";
import { ApiError } from "@/lib/api";
import type { AccessPermission, AppRole } from "@/lib/api/users";
import { errorMessage } from "@/lib/errors";
import { ROLE_BADGE_CLASS, splitPermissionName, SYSTEM_PERMISSIONS } from "@/lib/permissions";

const PAGE_SIZE = 10;
const NO_ROLES: AppRole[] = [];
const NO_PERMISSIONS: AccessPermission[] = [];

const HEADERS = ["Izin", "Grup", "Guard", "Dipakai oleh role", "Dibuat"];
const TH = "px-5 py-3.5 text-[12px] font-medium text-on-surface-muted whitespace-nowrap";
const FIELD = "w-full h-10 px-3 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary";
const MENU_ITEM = "w-full px-3.5 py-2 text-left text-[13px] font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed";
const ICON_BUTTON = "inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface disabled:opacity-45 disabled:cursor-not-allowed";
const PAGE_BUTTON = "px-2.5 py-1.5 rounded-lg border border-border bg-surface text-[12px] font-medium text-on-surface hover:bg-surface-muted disabled:bg-surface-muted disabled:text-on-surface-muted disabled:cursor-not-allowed transition-colors";
const BUTTON_PLAIN = "px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-[14px] font-medium text-on-surface transition-colors";
const EMPTY_TEXT = "text-center text-[14px] text-on-surface-muted";
const NEUTRAL_BADGE = "inline-flex w-fit px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-muted text-[12px] font-medium whitespace-nowrap";

const groupBadgeClass = (group: string) => {
  if (group === "kpi") return "bg-primary-soft text-on-primary-soft";
  if (group === "org") return "bg-info-soft text-on-info-soft";
  if (group === "master") return "bg-surface-muted text-on-surface-subtle";
  return "bg-warning-soft text-on-warning-soft";
};

function PermissionLabel({ name }: { name: string }) {
  const { group, action } = splitPermissionName(name);
  return (
    <>
      {action && <span className="text-on-surface-muted">{group}.</span>}
      <strong className="font-semibold text-on-surface">{action || name}</strong>
    </>
  );
}

function RoleBadges({ roles }: { roles: AppRole[] }) {
  if (roles.length === 0) return <span className={NEUTRAL_BADGE}>Belum dipakai</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {roles.map((role) => (
        <span key={role.id} className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${ROLE_BADGE_CLASS[role.tone]}`}>
          {role.name}
        </span>
      ))}
    </div>
  );
}

export default function IzinAksesPage() {
  const { showToast } = usePerforma();
  const permissionsQ = usePermissions();
  const rolesQ = useRoles();
  const { create, update, remove } = usePermissionActions();

  const permissions = permissionsQ.data ?? NO_PERMISSIONS;
  const roles = rolesQ.data ?? NO_ROLES;
  const saving = create.isPending || update.isPending;
  const loadError = permissionsQ.error ?? rolesQ.error;

  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [guardFilter, setGuardFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit" | null>(null);
  const [editingPerm, setEditingPerm] = useState<AccessPermission | null>(null);
  const [permName, setPermName] = useState("");
  const [permError, setPermError] = useState<string | null>(null);
  const [deletingPerm, setDeletingPerm] = useState<AccessPermission | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDeletingPerm(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const groups = useMemo(() => Array.from(new Set(permissions.map((p) => splitPermissionName(p.name).group))).sort(), [permissions]);
  const guards = useMemo(() => Array.from(new Set(permissions.map((p) => p.guard))).sort(), [permissions]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return permissions.filter((p) => p.name.toLowerCase().includes(q) && (groupFilter === "all" || splitPermissionName(p.name).group === groupFilter) && (guardFilter === "all" || p.guard === guardFilter));
  }, [permissions, search, groupFilter, guardFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const items = filtered.slice(startIndex, startIndex + PAGE_SIZE);
  const rangeStart = filtered.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + PAGE_SIZE, filtered.length);
  const emptyMessage = permissionsQ.isPending ? "Memuat data..." : "Tidak ada izin akses yang cocok dengan filter.";

  const rolesOf = (name: string) => roles.filter((r) => r.permissionNames.includes(name));
  const isSystem = (name?: string) => SYSTEM_PERMISSIONS.includes(name ?? "");
  const preview = splitPermissionName(permName.trim().toLowerCase());
  const usedCount = deletingPerm ? rolesOf(deletingPerm.name).length : 0;

  const openDrawer = (perm: AccessPermission | null) => {
    setOpenMenuId(null);
    setEditingPerm(perm);
    setPermName(perm?.name ?? "");
    setPermError(null);
    setDrawerMode(perm ? "edit" : "create");
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setEditingPerm(null);
    setPermError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    // nama lama dikirim apa adanya; hanya nama baru yang diubah ke huruf kecil dan diperiksa
    const unchanged = permName === editingPerm?.name;
    const name = unchanged ? permName : permName.trim().toLowerCase();
    if (!name) return setPermError("Nama izin wajib diisi.");
    if (!unchanged && !/^[a-z0-9._-]+$/.test(name)) return setPermError("Gunakan huruf kecil, angka, titik, strip, atau garis bawah tanpa spasi.");

    try {
      if (editingPerm) await update.mutateAsync({ id: editingPerm.id, name });
      else await create.mutateAsync(name);
      showToast(`Izin "${name}" berhasil disimpan.`);
      closeDrawer();
    } catch (err) {
      setPermError((err instanceof ApiError && err.errors?.name?.[0]) || errorMessage(err, "Gagal menyimpan izin akses."));
    }
  };

  const handleConfirmDelete = async () => {
    const perm = deletingPerm;
    if (!perm) return;
    setDeletingPerm(null);
    try {
      await remove.mutateAsync(perm.id);
      showToast(`Izin "${perm.name}" telah dihapus.`);
    } catch (err) {
      showToast(errorMessage(err, "Izin tidak bisa dihapus."), "error");
    }
  };

  const rowTone = (id: string) => (deletingPerm?.id === id ? "bg-danger-soft/30" : editingPerm?.id === id ? "bg-primary-soft/40" : "");

  return (
    <AppShell breadcrumbs={[{ label: "Pengaturan" }, { label: "Izin Akses" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-tight text-on-surface leading-8">Izin Akses</h1>
            <p className="text-[14px] text-on-surface-muted leading-5">Daftar izin yang dapat diberikan lewat role</p>
          </div>
          <Can permission="permission.manage">
            <button
              type="button"
              onClick={() => openDrawer(null)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors shrink-0"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Izin Baru</span>
            </button>
          </Can>
        </header>

        {loadError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {errorMessage(loadError)}
          </div>
        )}

        <section className="bg-surface border border-border rounded-xl p-3.5 sm:p-4 card-shadow grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari izin"
              aria-label="Cari izin"
              className={`${FIELD} pl-9 placeholder:text-on-surface-muted`}
            />
          </div>
          <select
            aria-label="Filter Grup"
            value={groupFilter}
            onChange={(e) => {
              setGroupFilter(e.target.value);
              setPage(1);
            }}
            className={FIELD}
          >
            <option value="all">Semua Grup</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter Guard"
            value={guardFilter}
            onChange={(e) => {
              setGuardFilter(e.target.value);
              setPage(1);
            }}
            className={FIELD}
          >
            <option value="all">Semua Guard</option>
            {guards.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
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
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={`px-5 py-12 ${EMPTY_TEXT}`}>
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  items.map((perm) => {
                    const { group } = splitPermissionName(perm.name);
                    return (
                      <tr key={perm.id} className={`transition-colors hover:bg-surface-subtle ${rowTone(perm.id)}`}>
                        <td className="px-5 py-3.5 font-mono text-[14px] whitespace-nowrap">
                          <PermissionLabel name={perm.name} />
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[12px] font-medium ${groupBadgeClass(group)}`}>{group}</span>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className="inline-flex px-2 py-0.5 rounded bg-surface-muted text-on-surface-subtle font-mono text-[12px] font-medium">{perm.guard}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <RoleBadges roles={rolesOf(perm.name)} />
                        </td>
                        <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle tabular-nums whitespace-nowrap">{perm.createdAt || "—"}</td>
                        <td className="px-5 py-3.5 text-right">
                          <Can permission="permission.manage">
                            <button
                              type="button"
                              onClick={(e) => {
                                setMenuAnchor(e.currentTarget);
                                setOpenMenuId(openMenuId === perm.id ? null : perm.id);
                              }}
                              aria-label={`Menu aksi ${perm.name}`}
                              aria-expanded={openMenuId === perm.id}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors"
                            >
                              <MoreVertical className="w-4.5 h-4.5" />
                            </button>
                          </Can>
                          {openMenuId === perm.id && (
                            <FloatingMenu anchor={menuAnchor} onClose={() => setOpenMenuId(null)}>
                              <button type="button" role="menuitem" onClick={() => openDrawer(perm)} className={`${MENU_ITEM} text-on-surface hover:bg-surface-subtle`}>
                                <Pencil className="w-4 h-4 text-on-surface-muted" />
                                <span>Ubah</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                disabled={isSystem(perm.name)}
                                title={isSystem(perm.name) ? "Izin bawaan sistem tidak bisa dihapus" : undefined}
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDeletingPerm(perm);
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
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-border">
            {items.length === 0 ? (
              <div className={`px-4 py-10 ${EMPTY_TEXT}`}>{emptyMessage}</div>
            ) : (
              items.map((perm) => {
                const { group } = splitPermissionName(perm.name);
                return (
                  <article key={perm.id} className={`p-4 flex flex-col gap-3 transition-colors ${rowTone(perm.id)}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[15px] leading-5 truncate">
                          <PermissionLabel name={perm.name} />
                        </p>
                        <div className="mt-1.5 flex items-center flex-wrap gap-1.5">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${groupBadgeClass(group)}`}>{group}</span>
                          <span className="inline-flex px-2 py-0.5 rounded bg-surface-muted text-on-surface-subtle font-mono text-[11px] font-medium">{perm.guard}</span>
                          <span className="text-[12px] text-on-surface-muted tabular-nums">• {perm.createdAt || "—"}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Can permission="permission.manage">
                          <button type="button" onClick={() => openDrawer(perm)} aria-label={`Ubah ${perm.name}`} className={`${ICON_BUTTON} text-on-surface-subtle hover:text-primary hover:border-primary/40`}>
                            <Pencil className="w-4 h-4" />
                          </button>
                        </Can>
                        <Can permission="permission.manage">
                          <button type="button" disabled={isSystem(perm.name)} onClick={() => setDeletingPerm(perm)} aria-label={`Hapus ${perm.name}`} className={`${ICON_BUTTON} text-danger hover:bg-danger-soft/50 hover:border-danger/40`}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </Can>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-on-surface-muted">Dipakai oleh role</span>
                      <RoleBadges roles={rolesOf(perm.name)} />
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <footer className="px-4 sm:px-5 py-3.5 border-t border-border bg-surface-subtle flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-on-surface-muted tabular-nums">
              {rangeStart}-{rangeEnd} dari {filtered.length}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} aria-label="Halaman sebelumnya" className={PAGE_BUTTON}>
                Sebelumnya
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-current={n === safePage ? "page" : undefined}
                  onClick={() => setPage(n)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-medium tabular-nums transition-colors ${n === safePage ? "bg-primary text-on-primary" : "border border-border bg-surface text-on-surface hover:bg-surface-muted"}`}
                >
                  {n}
                </button>
              ))}
              <button type="button" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)} aria-label="Halaman berikutnya" className={PAGE_BUTTON}>
                Berikutnya
              </button>
            </div>
          </footer>
        </section>
      </main>

      <RightDrawer
        open={drawerMode !== null}
        onClose={closeDrawer}
        title={drawerMode === "edit" ? "Ubah Izin" : "Izin Baru"}
        description={drawerMode === "edit" ? "Perbarui nama izin akses yang dipilih." : "Izin dipakai untuk membatasi akses fitur."}
        footer={
          <>
            <button type="button" onClick={closeDrawer} className={BUTTON_PLAIN}>
              Batal
            </button>
            <button type="submit" form="permission-form" disabled={saving} className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-[14px] font-medium text-on-primary transition-colors disabled:opacity-60">
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </>
        }
      >
        <form id="permission-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
          {drawerMode === "edit" && (
            <div className="rounded-lg border border-warning/30 bg-warning-soft p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-4.5 h-4.5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-[12px] leading-5 text-on-warning-soft">Mengganti nama izin yang sudah dipakai fitur akan membuat fitur itu tidak lagi berfungsi.</p>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="perm-name" className="text-[13px] font-medium text-on-surface">
              Nama izin{" "}
              <span className="text-danger" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="perm-name"
              type="text"
              value={permName}
              readOnly={isSystem(editingPerm?.name)}
              onChange={(e) => {
                setPermName(e.target.value);
                setPermError(null);
              }}
              aria-invalid={Boolean(permError)}
              placeholder="grup.aksi"
              className={`w-full h-10 px-3 rounded-lg border bg-surface read-only:bg-surface-muted font-mono text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${permError ? "border-danger focus:ring-danger/20" : "border-border focus:ring-primary/20 focus:border-primary"}`}
            />
            {permError && <span className="text-[12px] text-danger">{permError}</span>}
            <span className="text-[12px] text-on-surface-muted">{isSystem(editingPerm?.name) ? "Izin bawaan sistem, namanya tidak bisa diganti" : "grup.aksi, mis. kpi.assess"}</span>
            {preview.group && preview.action && (
              <div className="pt-1 flex items-center flex-wrap gap-2">
                <span className="text-[12px] text-on-surface-muted">Pratinjau:</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-soft text-on-primary-soft text-[12px] font-medium">
                  <span>Grup: {preview.group}</span>
                  <span aria-hidden="true">•</span>
                  <span>Aksi: {preview.action}</span>
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="perm-guard" className="text-[13px] font-medium text-on-surface">
              Guard
            </label>
            <input id="perm-guard" type="text" readOnly value={editingPerm?.guard ?? "web"} className="w-full h-10 px-3 rounded-lg border border-border bg-surface-muted font-mono text-[14px] text-on-surface-muted cursor-not-allowed" />
          </div>

          {drawerMode === "create" && (
            <div className="rounded-lg border border-info/30 bg-info-soft p-3.5 flex items-start gap-2.5">
              <Info className="w-4.5 h-4.5 text-info shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-[12px] leading-5 text-on-info-soft">Menambah izin di sini hanya menyediakan pilihannya. Fitur harus memeriksa izin ini di sistem agar berlaku.</p>
            </div>
          )}
        </form>
      </RightDrawer>

      <AnimatePresence>
        {deletingPerm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onClick={() => setDeletingPerm(null)} className="fixed inset-0 bg-on-surface/40" aria-hidden="true" />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-perm-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="relative z-10 w-full max-w-[440px] bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-5"
            >
              <div className="flex items-start gap-4">
                <span className="w-10 h-10 rounded-full bg-danger-soft text-danger flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </span>
                <div className="flex flex-col gap-1.5 min-w-0">
                  <h2 id="delete-perm-title" className="text-[16px] font-semibold text-on-surface leading-6">
                    Hapus izin?
                  </h2>
                  <p className="text-[14px] text-on-surface-subtle leading-5">
                    {usedCount === 0 ? "Izin ini belum dipakai oleh role mana pun dan akan dihapus permanen." : `Izin ini dipakai oleh ${usedCount} role dan akan dicabut dari role tersebut.`}
                  </p>
                  <p className="text-[12px] font-mono text-on-surface-muted mt-0.5">{deletingPerm.name}</p>
                </div>
              </div>
              <footer className="flex items-center justify-end gap-2.5 pt-1">
                <button type="button" onClick={() => setDeletingPerm(null)} className={BUTTON_PLAIN}>
                  Batal
                </button>
                <button type="button" onClick={handleConfirmDelete} className="px-4 py-2 rounded-lg bg-danger hover:bg-danger/90 text-[14px] font-medium text-on-danger transition-colors">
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
