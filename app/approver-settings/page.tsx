"use client";

import { Can } from "@/components/Can";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, ChevronDown, Clock, Info, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RightDrawer } from "@/components/RightDrawer";
import { AvatarCircle } from "@/components/StatusBadge";
import { companyHooks } from "@/hooks/use-master";
import { useApproverActions, useApproverRules } from "@/hooks/use-approvers";
import type { ActionResult } from "@/hooks/use-org";
import type { ApproverLevelConfig, ApproverRule, Company, UserAccount } from "@/lib/types";

type LevelNumber = 1 | 2 | 3;

const NO_COMPANIES: Company[] = [];

const LEVEL_DEFAULT_TONE: Record<LevelNumber, "primary" | "info" | "success"> = {
  1: "primary",
  2: "info",
  3: "success",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

interface ApproverDrawerContentProps {
  rule: ApproverRule;
  users: UserAccount[];
  onClose: () => void;
  onSave: (ruleId: string, updatedLevels: ApproverLevelConfig[]) => void;
}

function ApproverDrawerContent({ rule, users, onClose, onSave }: ApproverDrawerContentProps) {
  const [draftIds, setDraftIds] = useState<Record<LevelNumber, string | null>>(() => {
    const map: Record<LevelNumber, string | null> = { 1: null, 2: null, 3: null };
    rule.levels.forEach((lvl) => {
      map[lvl.level] = lvl.approverId ?? null;
    });
    return map;
  });

  const [queries, setQueries] = useState<Record<LevelNumber, string>>(() => {
    const map: Record<LevelNumber, string> = { 1: "", 2: "", 3: "" };
    rule.levels.forEach((lvl) => {
      map[lvl.level] = lvl.approverId ? lvl.approverName : "";
    });
    return map;
  });

  const [openLevel, setOpenLevel] = useState<LevelNumber | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (openLevel === null) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && !target.closest(`[data-combobox-level="${openLevel}"]`)) {
        setOpenLevel(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openLevel]);

  const duplicateUserIds = useMemo(() => {
    const counts = new Map<string, number>();
    ([1, 2, 3] as LevelNumber[]).forEach((lvl) => {
      const id = draftIds[lvl];
      if (id) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    });
    const dupes = new Set<string>();
    counts.forEach((count, id) => {
      if (count > 1) dupes.add(id);
    });
    return dupes;
  }, [draftIds]);

  const hasDuplicates = duplicateUserIds.size > 0;
  const hasAnyApprover = ([1, 2, 3] as LevelNumber[]).some((lvl) => Boolean(draftIds[lvl]));

  const handleSelectUser = (lvl: LevelNumber, user: UserAccount) => {
    setDraftIds((prev) => ({ ...prev, [lvl]: user.id }));
    setQueries((prev) => ({ ...prev, [lvl]: user.name }));
    setOpenLevel(null);
  };

  const handleClearLevel = (lvl: LevelNumber) => {
    setDraftIds((prev) => ({ ...prev, [lvl]: null }));
    setQueries((prev) => ({ ...prev, [lvl]: "" }));
    if (openLevel === lvl) {
      setOpenLevel(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasDuplicates || !hasAnyApprover) return;

    const updatedLevels: ApproverLevelConfig[] = ([1, 2, 3] as LevelNumber[]).map((lvl) => {
      const uid = draftIds[lvl];
      if (!uid) {
        return {
          level: lvl,
          approverId: null,
          approverName: "",
          roleTitle: "",
        };
      }
      const user = users.find((u) => u.id === uid);
      return {
        level: lvl,
        approverId: uid,
        approverName: user?.name ?? "",
        approverInitials: user?.initials ?? getInitials(user?.name ?? ""),
        avatarTone: LEVEL_DEFAULT_TONE[lvl],
        roleTitle: user?.roleLabel ?? "",
      };
    });

    onSave(rule.id, updatedLevels);
  };

  return (
    <RightDrawer
      open={true}
      onClose={onClose}
      title={`Ubah Approver: ${rule.areaName}`}
      description={rule.companyName}
      widthClass="w-[480px]"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
            Batal
          </button>
          <button
            type="submit"
            form="edit-approver-form"
            disabled={hasDuplicates || !hasAnyApprover}
            className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Simpan
          </button>
        </>
      }
    >
      <form id="edit-approver-form" ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-4">
        {hasDuplicates && (
          <div role="alert" className="rounded bg-danger-soft border border-danger/30 px-4 py-3 flex items-start gap-2.5 text-on-danger-soft">
            <AlertCircle className="w-4.5 h-4.5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            <span className="text-[12px] font-medium leading-4">Satu user tidak boleh menjadi approver di lebih dari satu level.</span>
          </div>
        )}

        {!hasDuplicates && !hasAnyApprover && (
          <div role="alert" className="rounded bg-danger-soft border border-danger/30 px-4 py-3 flex items-start gap-2.5 text-on-danger-soft">
            <AlertCircle className="w-4.5 h-4.5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            <span className="text-[12px] font-medium leading-4">Minimal satu level approver harus diisi untuk area ini.</span>
          </div>
        )}

        {([1, 2, 3] as LevelNumber[]).map((lvl) => {
          const selectedId = draftIds[lvl];
          const selectedUser = selectedId ? users.find((u) => u.id === selectedId) : null;
          const isDuplicate = Boolean(selectedId && duplicateUserIds.has(selectedId));
          const queryText = queries[lvl] ?? "";
          const isDropdownOpen = openLevel === lvl;

          // Show all users when input still equals the currently selected name or is empty
          const trimmed = queryText.trim().toLowerCase();
          const showAll = !trimmed || (selectedUser && trimmed === selectedUser.name.toLowerCase());
          const filteredUsers = showAll ? users : users.filter((u) => u.name.toLowerCase().includes(trimmed) || u.email.toLowerCase().includes(trimmed) || u.roleLabel.toLowerCase().includes(trimmed));

          return (
            <article key={lvl} className={`rounded-md border p-4 flex flex-col gap-2.5 transition-colors ${isDuplicate ? "border-danger bg-danger-soft/20" : "border-border bg-surface"}`}>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`approver-level-${lvl}`} className="text-[14px] font-semibold text-on-surface">
                  Level {lvl}
                </label>
                <button
                  type="button"
                  onClick={() => handleClearLevel(lvl)}
                  disabled={!selectedId && !queryText}
                  className="text-[12px] font-medium text-on-surface-muted hover:text-danger transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Kosongkan
                </button>
              </div>

              <div className="relative" data-combobox-level={lvl}>
                <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id={`approver-level-${lvl}`}
                  type="text"
                  role="combobox"
                  aria-expanded={isDropdownOpen}
                  aria-controls={`approver-listbox-${lvl}`}
                  aria-autocomplete="list"
                  value={queryText}
                  placeholder="Cari nama atau email pengguna..."
                  onFocus={() => setOpenLevel(lvl)}
                  onClick={() => setOpenLevel(lvl)}
                  onChange={(e) => {
                    setQueries((prev) => ({ ...prev, [lvl]: e.target.value }));
                    if (!isDropdownOpen) setOpenLevel(lvl);
                  }}
                  className={`w-full pl-9 pr-9 py-2 rounded border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none ${
                    isDuplicate ? "border-danger focus:border-danger" : "border-border focus:border-primary"
                  }`}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={`Buka daftar pengguna Level ${lvl}`}
                  onClick={() => setOpenLevel(isDropdownOpen ? null : lvl)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-on-surface p-0.5"
                >
                  <ChevronDown className={`w-4.5 h-4.5 transition-transform ${isDropdownOpen ? "rotate-180" : ""}`} />
                </button>

                {isDropdownOpen && (
                  <ul id={`approver-listbox-${lvl}`} role="listbox" className="absolute left-0 right-0 top-full mt-1 z-30 max-h-56 overflow-y-auto rounded-md border border-border bg-surface shadow-lg py-1">
                    {filteredUsers.length === 0 ? (
                      <li className="px-3 py-2.5 text-[12px] text-on-surface-muted">Pengguna tidak ditemukan.</li>
                    ) : (
                      filteredUsers.map((user) => {
                        const isSelected = selectedId === user.id;
                        return (
                          <li key={user.id} role="option" aria-selected={isSelected}>
                            <button
                              type="button"
                              onClick={() => handleSelectUser(lvl, user)}
                              className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2.5 hover:bg-surface-subtle transition-colors ${isSelected ? "bg-primary-soft/40" : ""}`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <AvatarCircle initials={user.initials} tone={user.avatarTone} size="sm" />
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[13px] font-medium text-on-surface truncate">{user.name}</span>
                                  <span className="text-[11px] text-on-surface-muted truncate">
                                    {user.email} · {user.roleLabel}
                                  </span>
                                </div>
                              </div>
                              {isSelected && <Check className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />}
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>
                )}
              </div>
            </article>
          );
        })}

        {/* Callout 1 */}
        <div className="rounded bg-info-soft border border-info/20 px-4 py-3 flex items-start gap-2.5 text-on-info-soft">
          <Info className="w-4.5 h-4.5 text-info shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[12px] leading-4">Level boleh dikosongkan. Jika hanya Level 3 yang diisi, persetujuan Level 3 langsung menyetujui penilaian.</p>
        </div>

        {/* Callout 2 */}
        <div className="rounded bg-surface-subtle border border-border px-4 py-3 flex items-start gap-2.5 text-on-surface-subtle">
          <Clock className="w-4.5 h-4.5 text-on-surface-muted shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[12px] leading-4">Perubahan hanya berlaku untuk penilaian yang diajukan setelahnya.</p>
        </div>
      </form>
    </RightDrawer>
  );
}

export default function PengaturanApproverPage() {
  const companiesQ = companyHooks.useList();
  const companies = companiesQ.data ?? NO_COMPANIES;

  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  const activeCompanyId = useMemo(() => {
    if (companies.some((c) => c.id === selectedCompanyId)) return selectedCompanyId;
    return companies[0]?.id ?? "";
  }, [companies, selectedCompanyId]);

  const { rules, users, isPending, error, usersError } = useApproverRules(activeCompanyId, companies);
  const { saveApprovers } = useApproverActions();

  const companyAreaRows = rules;

  const editingRule = useMemo(() => companyAreaRows.find((r) => r.id === editingRuleId) ?? null, [companyAreaRows, editingRuleId]);

  const handleSaveRule = async (ruleId: string, updatedLevels: ApproverLevelConfig[]): Promise<ActionResult> => {
    const targetRow = companyAreaRows.find((r) => r.id === ruleId);
    if (!targetRow) return { ok: false, error: "Area tidak ditemukan." };

    const res = await saveApprovers({
      companyId: targetRow.companyId,
      areaId: targetRow.areaId,
      areaName: targetRow.areaName,
      levels: updatedLevels,
    });
    if (res.ok) setEditingRuleId(null); // gagal: toast tampil, drawer tetap terbuka
    return res;
  };

  return (
    <AppShell breadcrumbs={[{ label: "Indikator KPI" }, { label: "Pengaturan Approver" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {(isPending || companiesQ.isPending) && (
          <p role="status" className="text-[13px] text-on-surface-muted">
            Memuat pengaturan approver...
          </p>
        )}
        {(error || companiesQ.error) && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat pengaturan approver: {error ?? companiesQ.error?.message}
          </div>
        )}
        {usersError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-warning-soft border border-warning/20 text-[13px] text-on-warning-soft">
            Daftar pengguna tidak bisa dimuat ({usersError}). Approver yang sudah ada tetap tampil, tetapi memilih approver baru memerlukan akses melihat pengguna.
          </div>
        )}

        {/* Page Header */}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">Pengaturan Approver</h1>
            <p className="text-[14px] leading-5 text-on-surface-muted">Penyetuju penilaian per area. Persetujuan berurutan dari level terendah.</p>
          </div>
        </header>

        {/* Company Filter Card */}
        <section className="bg-surface border border-border rounded-md p-3.5 sm:p-4 card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 w-full sm:w-auto">
            <label htmlFor="filter-perusahaan" className="text-[12px] font-medium text-on-surface-subtle shrink-0">
              Perusahaan
            </label>
            <select
              id="filter-perusahaan"
              value={activeCompanyId}
              onChange={(e) => {
                setSelectedCompanyId(e.target.value);
                setEditingRuleId(null);
              }}
              className="w-full sm:w-72 rounded border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-primary"
            >
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </div>
          <span className="text-[12px] text-on-surface-muted tabular-nums">{companyAreaRows.length} area terdaftar</span>
        </section>

        {/* Approver Table Card */}
        <section className="bg-surface border border-border rounded-md card-shadow overflow-hidden">
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-border">
            {companyAreaRows.length === 0 ? (
              <div className="px-4 py-10 text-center text-[14px] text-on-surface-muted">Belum ada area terdaftar untuk perusahaan ini.</div>
            ) : (
              companyAreaRows.map((rule) => {
                const isEditing = editingRuleId === rule.id;
                return (
                  <article key={rule.id} className={`p-4 flex flex-col gap-3 ${isEditing ? "bg-primary-soft/20" : ""}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-[15px] font-semibold text-on-surface">{rule.areaName}</h2>
                        <p className="text-[11px] text-on-surface-muted tabular-nums">Diperbarui: {rule.updatedAt || "—"}</p>
                      </div>
                      <Can permission="kpi.manage">
                        <button type="button" onClick={() => setEditingRuleId(rule.id)} className="px-3 py-1.5 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[12px] font-medium transition-colors shrink-0">
                          Ubah
                        </button>
                      </Can>
                    </div>

                    <div className="grid grid-cols-1 gap-2 rounded-lg bg-surface-subtle border border-border p-3">
                      {([1, 2, 3] as LevelNumber[]).map((lvlNum) => {
                        const lvl = rule.levels.find((item) => item.level === lvlNum);
                        const hasApprover = Boolean(lvl?.approverId);
                        const matchedUser = hasApprover ? users.find((u) => u.id === lvl?.approverId) : undefined;
                        const displayName = matchedUser?.name ?? lvl?.approverName ?? "";
                        const initials = matchedUser?.initials ?? lvl?.approverInitials ?? getInitials(displayName);
                        const tone = lvl?.avatarTone ?? LEVEL_DEFAULT_TONE[lvlNum];

                        return (
                          <div key={lvlNum} className="flex items-center justify-between gap-3 text-[13px]">
                            <span className="text-[12px] font-medium text-on-surface-muted shrink-0">Level {lvlNum}</span>
                            {hasApprover && displayName ? (
                              <div className="flex items-center gap-2 min-w-0">
                                <AvatarCircle initials={initials} tone={tone} size="sm" />
                                <span className="text-on-surface font-medium truncate">{displayName}</span>
                              </div>
                            ) : (
                              <span className="text-[12px] text-on-surface-muted">Tidak dipakai</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <div className="hidden md:block w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Area
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Level 1
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Level 2
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Level 3
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                    Diperbarui
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted text-right">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {companyAreaRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-[14px] text-on-surface-muted">
                      Belum ada area terdaftar untuk perusahaan ini.
                    </td>
                  </tr>
                ) : (
                  companyAreaRows.map((rule) => {
                    const isEditing = editingRuleId === rule.id;

                    return (
                      <tr key={rule.id} className={`transition-colors ${isEditing ? "bg-primary-soft/20 hover:bg-surface-subtle" : "hover:bg-surface-subtle"}`}>
                        <td className="px-5 py-4 text-[14px] font-semibold text-on-surface whitespace-nowrap">{rule.areaName}</td>

                        {([1, 2, 3] as LevelNumber[]).map((lvlNum) => {
                          const lvl = rule.levels.find((item) => item.level === lvlNum);
                          const hasApprover = Boolean(lvl?.approverId);
                          const matchedUser = hasApprover ? users.find((u) => u.id === lvl?.approverId) : undefined;
                          const displayName = matchedUser?.name ?? lvl?.approverName ?? "";
                          const initials = matchedUser?.initials ?? lvl?.approverInitials ?? getInitials(displayName);
                          const tone = lvl?.avatarTone ?? LEVEL_DEFAULT_TONE[lvlNum];

                          return (
                            <td key={lvlNum} className="px-5 py-4 whitespace-nowrap">
                              {hasApprover && displayName ? (
                                <div className="flex items-center gap-2.5">
                                  <AvatarCircle initials={initials} tone={tone} size="sm" />
                                  <span className="text-[14px] text-on-surface">{displayName}</span>
                                </div>
                              ) : (
                                <span className="text-[14px] text-on-surface-muted">Tidak dipakai</span>
                              )}
                            </td>
                          );
                        })}

                        <td className="px-5 py-4 text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">{rule.updatedAt || "—"}</td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <Can permission="kpi.manage">
                            <button type="button" onClick={() => setEditingRuleId(rule.id)} className="px-3 py-1.5 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[12px] font-medium transition-colors">
                              Ubah
                            </button>
                          </Can>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {editingRule && <ApproverDrawerContent key={editingRule.id} rule={editingRule} users={users} onClose={() => setEditingRuleId(null)} onSave={handleSaveRule} />}
    </AppShell>
  );
}
