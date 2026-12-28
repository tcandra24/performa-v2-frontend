"use client";

import { Can } from "@/components/Can";
import React, { useEffect, useState } from "react";
import { AlertTriangle, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RightDrawer } from "@/components/RightDrawer";
import { usePerforma } from "@/context/PerformaContext";
import { errorMessage } from "@/lib/errors";
import { useDebounced } from "@/hooks/use-debounced";
import { usePaginated } from "@/hooks/use-paginated";
import type { ApiMaster } from "@/lib/api/master";
import { pageWindow } from "@/lib/pagination";
import { qk } from "@/lib/query-keys";

export interface MasterEntityBase {
  id: string;
  name: string;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface MasterDrawerFormProps<T extends MasterEntityBase> {
  editingItem: T | null;
  nameLabel: string;
  namePlaceholder: string;
  activeHelperText: string;
  getInitialExtra?: (item: T | null) => Record<string, string>;
  renderExtraFields?: (extra: Record<string, string>, setExtra: React.Dispatch<React.SetStateAction<Record<string, string>>>) => React.ReactNode;
  onSave: (payload: { name: string; active: boolean; extra: Record<string, string> }) => void | Promise<void>;
}

function MasterDrawerForm<T extends MasterEntityBase>({ editingItem, nameLabel, namePlaceholder, activeHelperText, getInitialExtra, renderExtraFields, onSave }: MasterDrawerFormProps<T>) {
  const [name, setName] = useState(editingItem?.name ?? "");
  const [active, setActive] = useState(editingItem ? editingItem.active !== false : true);
  const [extra, setExtra] = useState<Record<string, string>>(() => (getInitialExtra ? getInitialExtra(editingItem) : {}));
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(`${nameLabel} wajib diisi.`);
      return;
    }
    try {
      await onSave({ name: trimmed, active, extra });
    } catch (err) {
      setError(errorMessage(err)); // mis. 422 dari backend; drawer tetap terbuka
    }
  };

  return (
    <form id="master-entity-form" onSubmit={handleSubmit} className="flex flex-col gap-6">
      {error && (
        <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="master-entity-name" className="text-[12px] font-medium text-on-surface">
          {nameLabel}{" "}
          <span className="text-danger" aria-hidden="true">
            *
          </span>
        </label>
        <input
          id="master-entity-name"
          type="text"
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError("");
          }}
          placeholder={namePlaceholder}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
        />
      </div>

      {renderExtraFields && renderExtraFields(extra, setExtra)}

      {/* Toggle Aktif */}
      <div className="pt-4 border-t border-border flex items-center justify-between gap-4">
        <div className="flex flex-col">
          <span className="text-[14px] font-semibold text-on-surface">Aktif</span>
          <span className="text-[12px] text-on-surface-muted">{activeHelperText}</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={active}
          aria-label={`Status aktif ${nameLabel.toLowerCase()}`}
          onClick={() => setActive((v) => !v)}
          className={`relative inline-flex items-center w-11 h-6 rounded-full transition-colors shrink-0 ${active ? "bg-primary" : "bg-surface-muted border border-border-strong"}`}
        >
          <span className={`inline-block w-5 h-5 rounded-full bg-surface shadow-sm transition-transform ${active ? "translate-x-5" : "translate-x-0.5"}`} />
        </button>
      </div>
    </form>
  );
}

interface MasterDataCrudProps<T extends MasterEntityBase> {
  entityTitle: string;
  entityLower: string;
  subtitle: string;
  ctaLabel: string;
  searchPlaceholder: string;
  nameLabel: string;
  namePlaceholder: string;
  activeHelperText: string;
  createDescription: string;
  editDescription: string;
  /** nama resource di API, mis. "units" (GET /master/units) */
  resource: string;
  mapItem: (row: ApiMaster) => T;
  /** Opsional: cek 'dipakai' di sisi klien. Dengan API, backend yang menolak (409). */
  isItemInUse?: (item: T) => boolean;
  onCreate: (payload: { name: string; active: boolean; extra: Record<string, string> }) => void | Promise<void>;
  onUpdate: (item: T, payload: { name: string; active: boolean; extra: Record<string, string> }) => void | Promise<void>;
  onDelete: (item: T) => void | Promise<void>;
  getInitialExtra?: (item: T | null) => Record<string, string>;
  renderExtraFields?: (extra: Record<string, string>, setExtra: React.Dispatch<React.SetStateAction<Record<string, string>>>) => React.ReactNode;
}

const PAGE_SIZE = 15;

export function MasterDataCrud<T extends MasterEntityBase>({
  entityTitle,
  entityLower,
  subtitle,
  ctaLabel,
  searchPlaceholder,
  nameLabel,
  namePlaceholder,
  activeHelperText,
  createDescription,
  editDescription,
  resource,
  mapItem,
  isItemInUse,
  onCreate,
  onUpdate,
  onDelete,
  getInitialExtra,
  renderExtraFields,
}: MasterDataCrudProps<T>) {
  const { showToast } = usePerforma();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<T | null>(null);
  const [pendingDeleteItem, setPendingDeleteItem] = useState<T | null>(null);
  const [saving, setSaving] = useState(false);

  // pencarian, filter, dan paginasi dikerjakan server
  const debouncedSearch = useDebounced(searchQuery.trim());
  const params = {
    page: currentPage,
    per_page: PAGE_SIZE,
    search: debouncedSearch || undefined,
    is_active: statusFilter === "all" ? undefined : statusFilter === "active" ? 1 : 0,
  };
  const listQ = usePaginated<ApiMaster, T>(qk.master(`${resource}-page`, params), `/master/${resource}`, params, mapItem);

  const paginatedItems = listQ.data?.rows ?? [];
  const total = listQ.data?.total ?? 0;
  const totalPages = listQ.data?.lastPage ?? 1;
  const safePage = Math.min(currentPage, totalPages);
  const loading = listQ.isPending;
  const loadError = listQ.isError ? errorMessage(listQ.error) : null;
  // mis. baris terakhir di halaman terakhir dihapus
  if (listQ.data && !listQ.isPlaceholderData && currentPage > totalPages) setCurrentPage(totalPages);

  const startCount = total === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endCount = Math.min(safePage * PAGE_SIZE, total);

  useEffect(() => {
    if (!pendingDeleteItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPendingDeleteItem(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingDeleteItem]);

  const openCreateDrawer = () => {
    setEditingItem(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: T) => {
    setEditingItem(item);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingItem(null);
  };

  const handleConfirmDelete = async () => {
    const item = pendingDeleteItem;
    if (!item) return;
    if (isItemInUse?.(item)) {
      setPendingDeleteItem(null);
      showToast("Data masih dipakai oleh data lain sehingga tidak bisa dihapus.", "error");
      return;
    }
    try {
      await onDelete(item);
    } catch (err) {
      showToast(errorMessage(err, "Data tidak bisa dihapus."), "error"); // mis. 409: masih dipakai
    } finally {
      setPendingDeleteItem(null);
    }
  };

  return (
    <AppShell breadcrumbs={[{ label: "Master Data" }, { label: entityTitle }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {/* Page Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">{entityTitle}</h1>
            <p className="text-[14px] leading-5 text-on-surface-muted">{subtitle}</p>
          </div>
          <Can permission="master.manage">
            <button
              type="button"
              onClick={openCreateDrawer}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors"
            >
              <Plus className="w-4.5 h-4.5" aria-hidden="true" />
              <span>{ctaLabel}</span>
            </button>
          </Can>
        </header>

        {loadError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {loadError}
          </div>
        )}

        {/* Toolbar */}
        <section className="bg-surface border border-border rounded-xl p-3.5 sm:p-4 card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0 w-full sm:w-auto">
            <div className="relative w-full sm:w-72 max-w-full">
              <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
            <select
              aria-label="Filter Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "all" | "active" | "inactive");
                setCurrentPage(1);
              }}
              className="w-full sm:w-44 rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>
          <span className="text-[12px] font-medium text-on-surface-muted tabular-nums">
            {total} {entityLower}
          </span>
        </section>

        {/* Table Card */}
        <section className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
          {loading ? (
            <div role="status" className="px-6 py-14 text-center text-[14px] text-on-surface-muted">
              Memuat data...
            </div>
          ) : paginatedItems.length === 0 ? (
            <div className="px-6 py-14 text-center flex flex-col items-center gap-2">
              <p className="text-[15px] font-semibold text-on-surface">Tidak ada {entityLower} ditemukan</p>
              <p className="text-[13px] text-on-surface-muted">Coba ubah kata kunci pencarian atau filter status.</p>
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-border">
                {paginatedItems.map((item) => {
                  const isActive = item.active !== false;
                  const isEditingRow = drawerOpen && editingItem?.id === item.id;
                  const isDeletingRow = pendingDeleteItem?.id === item.id;
                  const cardTone = isDeletingRow ? "bg-danger-soft/30" : isEditingRow ? "bg-primary-soft/40" : "";

                  return (
                    <article key={item.id} className={`p-4 flex flex-col gap-3 ${cardTone}`}>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-[15px] font-semibold text-on-surface min-w-0">{item.name}</h2>
                        {isActive ? (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[11px] font-medium shrink-0">Aktif</span>
                        ) : (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-medium shrink-0">Nonaktif</span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[12px] text-on-surface-subtle tabular-nums">
                        <div>
                          <span className="text-on-surface-muted block text-[11px]">Dibuat</span>
                          <span>{item.createdAt || "10 Jan 2025"}</span>
                        </div>
                        <div>
                          <span className="text-on-surface-muted block text-[11px]">Diperbarui</span>
                          <span>{item.updatedAt || "12 Mar 2026"}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                        <Can permission="master.manage">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(item)}
                            className={`px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-subtle text-[12px] font-medium ${isEditingRow ? "text-primary" : "text-on-surface"}`}
                          >
                            Ubah
                          </button>
                        </Can>
                        <Can permission="master.manage">
                          <button type="button" onClick={() => setPendingDeleteItem(item)} className="px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-danger-soft text-danger text-[12px] font-medium">
                            Hapus
                          </button>
                        </Can>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="hidden md:block w-full overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-subtle border-b border-border">
                    <tr>
                      <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                        Nama
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                        Status
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                        Dibuat
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                        Diperbarui
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted text-right">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedItems.map((item) => {
                      const isActive = item.active !== false;
                      const isEditingRow = drawerOpen && editingItem?.id === item.id;
                      const isDeletingRow = pendingDeleteItem?.id === item.id;

                      const rowClass = isDeletingRow ? "bg-danger-soft/30" : isEditingRow ? "bg-primary-soft/40" : "hover:bg-surface-subtle transition-colors";

                      return (
                        <tr key={item.id} className={rowClass}>
                          <td className="px-5 py-3.5 text-[14px] font-semibold text-on-surface">{item.name}</td>
                          <td className="px-5 py-3.5">
                            {isActive ? (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[12px] font-medium">Aktif</span>
                            ) : (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">Nonaktif</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle tabular-nums whitespace-nowrap">{item.createdAt || "10 Jan 2025"}</td>
                          <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle tabular-nums whitespace-nowrap">{item.updatedAt || "12 Mar 2026"}</td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <Can permission="master.manage">
                              <button type="button" onClick={() => openEditDrawer(item)} className={`text-[12px] font-medium mr-3 transition-colors ${isEditingRow ? "text-primary" : "text-on-surface-subtle hover:text-on-surface"}`}>
                                Ubah
                              </button>
                            </Can>
                            <Can permission="master.manage">
                              <button type="button" onClick={() => setPendingDeleteItem(item)} className="text-danger hover:underline text-[12px] font-medium transition-colors">
                                Hapus
                              </button>
                            </Can>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Pagination */}
          <footer className="px-4 sm:px-5 py-3.5 border-t border-border bg-surface-subtle flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
            <span className="text-[12px] text-on-surface-muted tabular-nums">{total === 0 ? `Menampilkan 0 dari 0 ${entityLower}` : `Menampilkan ${startCount}–${endCount} dari ${total} ${entityLower}`}</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(safePage - 1)}
                aria-label="Halaman sebelumnya"
                className={`px-2.5 py-1.5 rounded border text-[12px] font-medium transition-colors ${
                  safePage <= 1 ? "border-border bg-surface-muted text-on-surface-muted cursor-not-allowed" : "border-border bg-surface hover:bg-surface-subtle text-on-surface"
                }`}
              >
                Sebelumnya
              </button>
              {pageWindow(safePage, totalPages).map((pageNum) => {
                const isCurrent = pageNum === safePage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`px-3 py-1.5 rounded text-[12px] font-medium tabular-nums transition-colors ${isCurrent ? "bg-primary text-on-primary" : "border border-border bg-surface hover:bg-surface-subtle text-on-surface"}`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(safePage + 1)}
                aria-label="Halaman berikutnya"
                className={`px-2.5 py-1.5 rounded border text-[12px] font-medium transition-colors ${
                  safePage >= totalPages ? "border-border bg-surface-muted text-on-surface-muted cursor-not-allowed" : "border-border bg-surface hover:bg-surface-subtle text-on-surface"
                }`}
              >
                Berikutnya
              </button>
            </div>
          </footer>
        </section>
      </main>

      {/* RIGHT-SIDE SHEET (480px): Baru / Ubah */}
      <RightDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={editingItem ? `Ubah ${entityTitle}` : ctaLabel}
        description={editingItem ? editDescription : createDescription}
        footer={
          <>
            <button type="button" onClick={closeDrawer} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
              Batal
            </button>
            <button
              type="submit"
              form="master-entity-form"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </>
        }
      >
        {drawerOpen && (
          <MasterDrawerForm
            key={editingItem?.id || "new-entity"}
            editingItem={editingItem}
            nameLabel={nameLabel}
            namePlaceholder={namePlaceholder}
            activeHelperText={activeHelperText}
            getInitialExtra={getInitialExtra}
            renderExtraFields={renderExtraFields}
            onSave={async (payload) => {
              setSaving(true);
              try {
                if (editingItem) {
                  await onUpdate(editingItem, payload);
                } else {
                  await onCreate(payload);
                }
                closeDrawer(); // hanya jika berhasil; jika gagal, error tampil di form
              } finally {
                setSaving(false);
              }
            }}
          />
        )}
      </RightDrawer>

      {/* CENTERED CONFIRMATION DIALOG */}
      {pendingDeleteItem && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-4" onClick={() => setPendingDeleteItem(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-master-title"
            aria-describedby="delete-master-desc"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-110 bg-surface border border-border rounded-xl shadow-2xl p-4 sm:p-6 flex flex-col gap-5"
          >
            <div className="flex items-start gap-4">
              <span className="w-10 h-10 rounded-full bg-danger-soft text-danger flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1.5 min-w-0">
                <h2 id="delete-master-title" className="text-[16px] font-semibold text-on-surface">
                  Hapus {entityLower}?
                </h2>
                <p id="delete-master-desc" className="text-[14px] leading-5 text-on-surface-subtle text-pretty">
                  Data yang sudah dipakai tidak bisa dihapus. Anda bisa menonaktifkannya.
                </p>
              </div>
            </div>

            <footer className="flex items-center justify-end gap-3 pt-2">
              <button type="button" onClick={() => setPendingDeleteItem(null)} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
                Batal
              </button>
              <button type="button" onClick={handleConfirmDelete} className="px-4 py-2 rounded-lg bg-danger hover:bg-danger/90 text-on-danger text-[14px] font-medium transition-colors">
                Hapus
              </button>
            </footer>
          </div>
        </div>
      )}
    </AppShell>
  );
}
