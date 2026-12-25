"use client";

import { Can } from "@/components/Can";
import React, { useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, Clock, Lock, LockOpen, Plus, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RightDrawer } from "@/components/RightDrawer";
import { ScoreRulesDrawer } from "@/components/ScoreRulesDrawer";
import { usePerforma } from "@/context/PerformaContext";
import { useIndicatorActions, useIndicatorLookups, useIndicatorTemplate } from "@/hooks/use-indicators";
import type { ActionResult } from "@/hooks/use-org";
import { evaluateTemplateReadiness } from "@/lib/kpi-calc";
import type { IndicatorDirection, IndicatorKind, IndicatorScoreSource, KpiIndicatorItem, KpiTemplate, ScoreColorToken, ScoreRule } from "@/lib/types";

const SCORE_PILL_COLOR: Record<ScoreColorToken, string> = {
  "score-1": "bg-score-1 text-on-primary",
  "score-2": "bg-score-2 text-on-surface",
  "score-3": "bg-score-3 text-on-surface",
  "score-4": "bg-score-4 text-on-surface",
  "score-5": "bg-score-5 text-on-surface",
};

function IndikatorDetailPageContent() {
  const params = useParams<{ id: string }>();
  const { template, templates, isPending, notFound, error } = useIndicatorTemplate(params.id);

  if (isPending) {
    return (
      <AppShell breadcrumbs={[{ label: "Indikator KPI", href: "/indicator" }, { label: "Memuat..." }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div role="status" className="h-32 rounded-xl bg-surface border border-border animate-pulse" />
        </main>
      </AppShell>
    );
  }

  if (error && !notFound) {
    return (
      <AppShell breadcrumbs={[{ label: "Indikator KPI", href: "/indicator" }, { label: "Gagal memuat" }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat indikator: {error}
          </div>
        </main>
      </AppShell>
    );
  }

  if (!template) {
    return (
      <AppShell breadcrumbs={[{ label: "Indikator KPI", href: "/indicator" }, { label: "Tidak ditemukan" }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="bg-surface border border-border rounded-xl p-6 sm:p-10 text-center flex flex-col items-center gap-3">
            <h1 className="text-[18px] font-semibold text-on-surface">Indikator tidak ditemukan</h1>
            <p className="text-[14px] text-on-surface-muted">Templat indikator KPI mungkin sudah dihapus atau ID tidak valid.</p>
            <Link href="/indicator" className="mt-2 px-4 py-2 rounded-lg bg-primary text-on-primary text-[14px] font-medium">
              Kembali ke Indikator KPI
            </Link>
          </div>
        </main>
      </AppShell>
    );
  }

  return <IndikatorDetailView key={template.id} template={template} templates={templates} />;
}

function IndikatorDetailView({ template, templates }: { template: KpiTemplate; templates: KpiTemplate[] }) {
  const router = useRouter();
  const { showToast } = usePerforma();
  const { companies, areas, departments, positions, units } = useIndicatorLookups();
  const { createNewVersion, activateIndicator, deactivateIndicator, updateIndicator, saveDetail, deleteDetail, saveScores } = useIndicatorActions();

  const isLocked = Boolean(template.locked);
  const isActive = (template.status || "aktif") === "aktif";
  const readiness = useMemo(() => evaluateTemplateReadiness(template), [template]);

  const versionHistory = useMemo(() => {
    const groupKey = template.versionGroupId || template.id;
    return templates.filter((t) => (t.versionGroupId || t.id) === groupKey).sort((a, b) => (b.version || 1) - (a.version || 1));
  }, [templates, template]);

  // Edit Header Drawer state
  const [editHeaderOpen, setEditHeaderOpen] = useState(false);
  const [hdrName, setHdrName] = useState(template.name);
  const [hdrCompanyId, setHdrCompanyId] = useState(template.companyId || companies[0]?.id || "");
  const [hdrAreaId, setHdrAreaId] = useState(template.areaId || areas[0]?.id || "");
  const [hdrDeptId, setHdrDeptId] = useState(template.departmentId || departments[0]?.id || "");
  const [hdrPosId, setHdrPosId] = useState(template.positionId);

  // Add/Edit Item Drawer state
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemUnitName, setItemUnitName] = useState("Persen");
  const [itemTarget, setItemTarget] = useState("100");
  const [itemWeight, setItemWeight] = useState("20");
  const [itemKind, setItemKind] = useState<IndicatorKind>("Persen");
  const [itemDirection, setItemDirection] = useState<IndicatorDirection>("Makin tinggi makin baik");
  const [itemScoreSource, setItemScoreSource] = useState<IndicatorScoreSource>("Pencapaian");

  const [saving, setSaving] = useState(false);

  // Score Rules Drawer state
  const [scoreRuleItemId, setScoreRuleItemId] = useState<string | null>(null);
  const activeScoreRuleItem = useMemo(() => template.items.find((i) => i.id === scoreRuleItemId) || null, [template.items, scoreRuleItemId]);

  const openEditHeader = () => {
    setHdrName(template.name);
    setHdrCompanyId(template.companyId || companies[0]?.id || "");
    setHdrAreaId(template.areaId || areas[0]?.id || "");
    setHdrDeptId(template.departmentId || departments[0]?.id || "");
    setHdrPosId(template.positionId);
    setEditHeaderOpen(true);
  };

  const handleSaveHeader = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hdrName.trim()) return;
    setSaving(true);
    const res = await updateIndicator(template.id, {
      name: hdrName,
      companyId: hdrCompanyId,
      areaId: hdrAreaId,
      departmentId: hdrDeptId,
      positionId: hdrPosId,
    });
    if (res.ok) setEditHeaderOpen(false); // gagal: alasan tampil sebagai toast

    setSaving(false);
  };

  const editingItem = useMemo(() => (editingItemId ? template.items.find((i) => i.id === editingItemId) : undefined), [template.items, editingItemId]);
  const remainingWeightAvailable = Math.max(0, 100 - (readiness.totalWeight - (editingItem?.weight || 0)));

  const openAddItem = () => {
    const avail = Math.max(0, 100 - readiness.totalWeight);
    setEditingItemId(null);
    setItemName("");
    setItemDesc("");
    setItemUnitName("Persen");
    setItemTarget("100");
    setItemWeight(String(avail > 0 ? Math.min(20, avail) : 20));
    setItemKind("Persen");
    setItemDirection("Makin tinggi makin baik");
    setItemScoreSource("Pencapaian");
    setItemDrawerOpen(true);
  };

  const openEditItem = (item: KpiIndicatorItem) => {
    setEditingItemId(item.id);
    setItemName(item.name);
    setItemDesc(item.formulaNote ?? item.description);
    setItemUnitName(item.unitName);
    setItemTarget(item.target === "Ya" ? "100" : String(item.target));
    setItemWeight(String(item.weight));
    setItemKind(item.kind || (item.unitType === "yes_no" ? "Ya/Tidak" : item.unitType === "percent" ? "Persen" : "Umum"));
    setItemDirection(item.direction || (item.unitType === "unit_inverse" ? "Makin rendah makin baik" : "Makin tinggi makin baik"));
    setItemScoreSource(item.scoreSource || (item.unitType === "percent" ? "Pencapaian" : "Nilai langsung"));
    setItemDrawerOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;

    const matched = units.find((u) => u.name === itemUnitName) || units[0];
    // satuan bertipe Ya/Tidak otomatis menjadikan butir Ya/Tidak (sama seperti sebelumnya)
    const kind: IndicatorKind = itemKind === "Ya/Tidak" || matched?.type === "yes_no" ? "Ya/Tidak" : itemKind;

    let unitId: string | undefined;
    if (kind === "Ya/Tidak") {
      unitId = matched?.type === "yes_no" ? matched.id : units.find((u) => u.type === "yes_no")?.id;
      if (!unitId) {
        showToast("Belum ada satuan bertipe Ya/Tidak. Tambahkan lebih dulu di Master > Satuan.", "error");
        return;
      }
    } else {
      unitId = matched?.id;
      if (!unitId) {
        showToast("Pilih satuan terlebih dahulu.", "error");
        return;
      }
    }

    setSaving(true);

    const res = await saveDetail(template.id, editingItemId, {
      name: itemName,
      description: itemDesc,
      unitId,
      target: Number(itemTarget) || 100,
      weight: Math.max(1, Math.min(100, Number(itemWeight) || 10)),
      kind,
      direction: itemDirection,
      scoreSource: itemScoreSource,
    });
    if (res.ok) setItemDrawerOpen(false); // gagal (mis. bobot > 100): toast, drawer tetap terbuka

    setSaving(false);
  };

  const handleDeleteItem = async (itemId: string) => {
    if (isLocked) return;
    await deleteDetail(itemId);
  };

  const handleSaveScoreRules = async (itemId: string, rules: ScoreRule[]): Promise<ActionResult> => {
    const item = template.items.find((i) => i.id === itemId);
    const yesNo = item?.unitType === "yes_no" || item?.kind === "Ya/Tidak";
    return saveScores(itemId, rules, yesNo);
  };

  const handleCreateNewVersion = async () => {
    const res = await createNewVersion(template.id);
    if (res.ok) router.push(`/indicator/${res.id}`);
  };

  return (
    <AppShell breadcrumbs={[{ label: "Indikator KPI", href: "/indicator" }, { label: template.name }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {/* Blue Locked Banner */}
        {isLocked && (
          <div role="status" className="rounded-xl bg-info-soft border border-info/30 px-4 py-3 sm:px-5 sm:py-3.5 flex items-start sm:items-center gap-3 text-on-info-soft">
            <Lock className="w-5 h-5 text-info shrink-0 mt-0.5 sm:mt-0" />
            <span className="text-[13px] sm:text-[14px] font-semibold">Indikator sudah dipakai pada penilaian dan terkunci. Buat versi baru untuk mengubahnya.</span>
          </div>
        )}

        {/* Detail Header Card */}
        <header className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[20px] sm:text-[24px] leading-7 sm:leading-8 font-semibold tracking-[-0.3px] text-on-surface">{template.name}</h1>
              {isActive ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[12px] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                  <span>Aktif</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-on-surface-muted" aria-hidden="true" />
                  <span>Nonaktif</span>
                </span>
              )}
              {isLocked ? (
                <span title="Terkunci karena sudah dipakai penilaian" aria-label="Terkunci" className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-info-soft text-on-info-soft">
                  <Lock className="w-4 h-4" />
                </span>
              ) : (
                <span title="Belum terkunci" aria-label="Belum terkunci" className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-subtle border border-border text-on-surface-subtle">
                  <LockOpen className="w-4 h-4" />
                </span>
              )}
            </div>
            <p className="text-[14px] text-on-surface-muted">
              {template.areaName || "Cabang Surabaya"} • {template.departmentName} • {template.positionName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <Can permission="kpi.manage">
              <button
                type="button"
                disabled={isLocked}
                onClick={openEditHeader}
                className={`px-3.5 py-2 rounded-lg text-[14px] font-medium transition-colors ${isLocked ? "text-on-surface-muted cursor-not-allowed" : "text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle"}`}
              >
                Ubah
              </button>
            </Can>

            <Can permission="kpi.manage">
              <button
                type="button"
                onClick={handleCreateNewVersion}
                className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-[14px] font-medium transition-colors ${
                  isLocked ? "bg-primary hover:bg-primary-hover text-on-primary" : "bg-surface border border-border hover:bg-surface-subtle text-on-surface"
                }`}
              >
                Buat Versi Baru
              </button>
            </Can>

            {!isLocked &&
              (isActive ? (
                <Can permission="kpi.manage">
                  <button
                    type="button"
                    onClick={async () => {
                      setSaving(true);
                      await deactivateIndicator(template.id);
                      setSaving(false);
                    }}
                    disabled={saving}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {saving ? "Menonaktifkan..." : "Nonaktifkan"}
                  </button>
                </Can>
              ) : (
                <Can permission="kpi.manage">
                  <button
                    type="button"
                    disabled={!readiness.ready || saving}
                    title={readiness.ready ? "Aktifkan indikator KPI" : "Lengkapi seluruh poin pada kartu Kesiapan untuk mengaktifkan"}
                    onClick={async () => {
                      setSaving(true);
                      await activateIndicator(template.id);
                      setSaving(false);
                    }}
                    className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-[14px] font-medium transition-colors ${readiness.ready ? "bg-primary hover:bg-primary-hover text-on-primary disabled:opacity-60 disabled:cursor-not-allowed" : "bg-primary/40 text-on-primary cursor-not-allowed"}`}
                  >
                    {saving ? "Mengaktifkan..." : "Aktifkan"}
                  </button>
                </Can>
              ))}
          </div>
        </header>

        {/* Main Grid: Left Butir Indikator + Right Kesiapan & Riwayat Versi */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Table Card */}
          <section className="lg:col-span-8 xl:col-span-9 bg-surface border border-border rounded-xl card-shadow overflow-hidden">
            <header className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-border flex flex-wrap items-center justify-between gap-3 sm:gap-4">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
                <h2 className="text-[16px] font-semibold text-on-surface">Butir Indikator</h2>
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[12px] font-medium tabular-nums ${
                    readiness.totalWeight === 100 ? "bg-success-soft text-on-success-soft" : readiness.totalWeight > 100 ? "bg-danger-soft text-on-danger-soft" : "bg-warning-soft text-on-warning-soft"
                  }`}
                >
                  Total bobot {readiness.totalWeight} / 100
                </div>
              </div>
              <Can permission="kpi.manage">
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={openAddItem}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-[14px] font-medium transition-colors ${
                    isLocked ? "bg-surface-muted text-on-surface-muted cursor-not-allowed" : "bg-primary hover:bg-primary-hover text-on-primary"
                  }`}
                >
                  <Plus className="w-4.5 h-4.5" />
                  <span>Tambah Butir</span>
                </button>
              </Can>
            </header>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-border">
              {template.items.length === 0 ? (
                <div className="px-4 py-10 text-center text-[14px] text-on-surface-muted">Belum ada butir indikator. Klik &ldquo;Tambah Butir&rdquo; untuk menambahkan indikator penilaian.</div>
              ) : (
                template.items.map((item, idx) => {
                  const kindLabel = item.kind || (item.unitType === "yes_no" ? "Ya/Tidak" : item.unitType === "percent" ? "Persen" : "Umum");
                  const directionLabel = item.direction || (item.unitType === "unit_inverse" ? "Makin rendah makin baik" : "Makin tinggi makin baik");
                  const scoreSourceLabel = item.scoreSource || (item.unitType === "percent" ? "Pencapaian" : "Nilai langsung");
                  const sortedRules = [...(item.scoreRules || [])].sort((a, b) => a.level - b.level);

                  return (
                    <article key={item.id} className="p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <span className="text-[12px] font-semibold text-on-surface-muted tabular-nums mt-0.5 shrink-0">#{idx + 1}</span>
                          <h3 className="text-[14px] font-semibold text-on-surface">{item.name}</h3>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-medium shrink-0">{kindLabel}</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-subtle border border-border p-2.5 text-[12px]">
                        <div>
                          <p className="text-on-surface-muted text-[11px]">Target</p>
                          <p className="font-semibold text-on-surface tabular-nums">{item.target}</p>
                        </div>
                        <div>
                          <p className="text-on-surface-muted text-[11px]">Satuan</p>
                          <p className="font-medium text-on-surface truncate">{item.unitName}</p>
                        </div>
                        <div>
                          <p className="text-on-surface-muted text-[11px]">Bobot</p>
                          <p className="font-semibold text-on-surface tabular-nums">{item.weight}%</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="text-on-surface-muted">
                          {directionLabel} • {scoreSourceLabel}
                        </span>
                        {sortedRules.length === 0 ? (
                          <span className="font-medium text-danger">Aturan skor: Belum ada</span>
                        ) : (
                          <div className="flex items-center gap-1">
                            {sortedRules.map((sr) => (
                              <span key={sr.id} className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-semibold tabular-nums ${SCORE_PILL_COLOR[sr.color]}`}>
                                {sr.level}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
                        <Can permission="kpi.manage">
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setScoreRuleItemId(item.id)}
                            className={`px-3 py-1.5 rounded-lg border border-border text-[12px] font-medium ${isLocked ? "bg-surface-muted text-on-surface-muted cursor-not-allowed" : "bg-surface hover:bg-surface-subtle text-primary"}`}
                          >
                            Aturan skor
                          </button>
                        </Can>
                        <Can permission="kpi.manage">
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => openEditItem(item)}
                            className={`px-3 py-1.5 rounded-lg border border-border text-[12px] font-medium ${isLocked ? "bg-surface-muted text-on-surface-muted cursor-not-allowed" : "bg-surface hover:bg-surface-subtle text-on-surface"}`}
                          >
                            Ubah
                          </button>
                        </Can>
                        <Can permission="kpi.manage">
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => handleDeleteItem(item.id)}
                            className={`px-3 py-1.5 rounded-lg border border-border text-[12px] font-medium ${isLocked ? "bg-surface-muted text-on-surface-muted cursor-not-allowed" : "bg-surface hover:bg-danger-soft text-danger"}`}
                          >
                            Hapus
                          </button>
                        </Can>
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
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted">
                      No
                    </th>
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted">
                      Deskripsi
                    </th>
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted">
                      Satuan
                    </th>
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                      Target
                    </th>
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                      Bobot (%)
                    </th>
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted">
                      Jenis
                    </th>
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted">
                      Arah
                    </th>
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted">
                      Skor dari
                    </th>
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted">
                      Aturan skor
                    </th>
                    <th scope="col" className="px-3 py-3 text-[12px] font-medium text-on-surface-muted text-right">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {template.items.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-6 py-10 text-center text-[14px] text-on-surface-muted">
                        Belum ada butir indikator. Klik &ldquo;Tambah Butir&rdquo; untuk menambahkan indikator penilaian.
                      </td>
                    </tr>
                  ) : (
                    template.items.map((item, idx) => {
                      const kindLabel = item.kind || (item.unitType === "yes_no" ? "Ya/Tidak" : item.unitType === "percent" ? "Persen" : "Umum");
                      const directionLabel = item.direction || (item.unitType === "unit_inverse" ? "Makin rendah makin baik" : "Makin tinggi makin baik");
                      const scoreSourceLabel = item.scoreSource || (item.unitType === "percent" ? "Pencapaian" : "Nilai langsung");
                      const sortedRules = [...(item.scoreRules || [])].sort((a, b) => a.level - b.level);

                      return (
                        <tr key={item.id} className="hover:bg-surface-subtle/50 transition-colors">
                          <td className="px-3 py-3.5 text-[12px] text-on-surface-muted tabular-nums">{idx + 1}</td>
                          <td className="px-3 py-3.5 text-[14px] font-semibold text-on-surface">{item.name}</td>
                          <td className="px-3 py-3.5 text-[12px] text-on-surface-subtle whitespace-nowrap">{item.unitName}</td>
                          <td className="px-3 py-3.5 text-[12px] text-on-surface text-right tabular-nums">{item.target}</td>
                          <td className="px-3 py-3.5 text-[12px] text-on-surface text-right tabular-nums">{item.weight}</td>
                          <td className="px-3 py-3.5 text-[12px] text-on-surface-subtle whitespace-nowrap">{kindLabel}</td>
                          <td className="px-3 py-3.5 text-[12px] text-on-surface-subtle">{directionLabel}</td>
                          <td className="px-3 py-3.5 text-[12px] text-on-surface-subtle whitespace-nowrap">{scoreSourceLabel}</td>
                          <td className="px-3 py-3.5">
                            {sortedRules.length === 0 ? (
                              <span className="text-[12px] font-medium text-danger whitespace-nowrap">Belum ada</span>
                            ) : (
                              <div className="flex items-center gap-1">
                                {sortedRules.map((sr) => (
                                  <span key={sr.id} className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-semibold tabular-nums ${SCORE_PILL_COLOR[sr.color]}`}>
                                    {sr.level}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3.5 text-right whitespace-nowrap">
                            <Can permission="kpi.manage">
                              <button
                                type="button"
                                disabled={isLocked}
                                onClick={() => setScoreRuleItemId(item.id)}
                                className={`text-[12px] font-medium mr-2.5 ${isLocked ? "text-on-surface-muted cursor-not-allowed" : "text-primary hover:text-primary-hover"}`}
                              >
                                Aturan skor
                              </button>
                            </Can>
                            <Can permission="kpi.manage">
                              <button
                                type="button"
                                disabled={isLocked}
                                onClick={() => openEditItem(item)}
                                className={`text-[12px] font-medium mr-2.5 ${isLocked ? "text-on-surface-muted cursor-not-allowed" : "text-on-surface-subtle hover:text-on-surface"}`}
                              >
                                Ubah
                              </button>
                            </Can>
                            <Can permission="kpi.manage">
                              <button type="button" disabled={isLocked} onClick={() => handleDeleteItem(item.id)} className={`text-[12px] font-medium ${isLocked ? "text-on-surface-muted cursor-not-allowed" : "text-danger hover:underline"}`}>
                                Hapus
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

          {/* Right Column: Kesiapan + Riwayat Versi */}
          <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-6">
            <article className="bg-surface border border-border rounded-xl p-4 sm:p-6 card-shadow flex flex-col gap-4">
              <h2 className="text-[16px] font-semibold text-on-surface">Kesiapan</h2>
              <ul className="flex flex-col gap-3">
                {readiness.checks.map((chk) => {
                  const status = chk.status || (chk.passed ? "passed" : "failed");
                  return (
                    <li key={chk.id} className="flex items-start gap-2.5">
                      {status === "passed" && <CheckCircle2 className="w-4.5 h-4.5 text-success shrink-0 mt-0.5" />}
                      {status === "pending" && <Clock className="w-4.5 h-4.5 text-warning shrink-0 mt-0.5" />}
                      {status === "failed" && <XCircle className="w-4.5 h-4.5 text-danger shrink-0 mt-0.5" />}
                      <span className={`text-[14px] leading-5 ${status === "failed" ? "text-on-danger-soft" : "text-on-surface"}`}>{chk.label}</span>
                    </li>
                  );
                })}
              </ul>
            </article>

            <article className="bg-surface-subtle border border-border rounded-xl p-4 sm:p-6 flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-on-surface">Riwayat versi</h2>
              <div className="flex flex-col gap-2">
                {versionHistory.map((ver) => {
                  const verActive = (ver.status || "aktif") === "aktif";
                  const isCurrent = ver.id === template.id;
                  const inactiveLabel = ver.locked ? "Nonaktif" : "Draft";
                  return (
                    <Link key={ver.id} href={`/indicator/${ver.id}`} className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg transition-colors ${isCurrent ? "bg-surface border border-border shadow-xs" : "hover:bg-surface"}`}>
                      <span className={`text-[14px] tabular-nums ${verActive || isCurrent ? "font-semibold text-on-surface" : "text-on-surface-muted"}`}>v{ver.version || 1}</span>
                      {verActive ? (
                        <span className="px-2 py-0.5 rounded-full bg-success-soft text-on-success-soft text-[12px] font-medium">Aktif</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">{inactiveLabel}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </article>
          </aside>
        </div>
      </main>

      {/* Drawer: Ubah Indikator (480px) */}
      <RightDrawer
        open={editHeaderOpen}
        onClose={() => setEditHeaderOpen(false)}
        title="Ubah Indikator"
        description="Perbarui nama dan cakupan jabatan indikator KPI."
        footer={
          <>
            <button type="button" onClick={() => setEditHeaderOpen(false)} className="px-4 py-2 rounded-lg bg-surface border border-border text-on-surface text-[14px] font-medium">
              Batal
            </button>
            <button type="submit" disabled={saving} form="edit-tpl-form" className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium disabled:opacity-60 disabled:cursor-not-allowed">
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </>
        }
      >
        <form id="edit-tpl-form" onSubmit={handleSaveHeader} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-on-surface">
              Nama indikator <span className="text-danger">*</span>
            </label>
            <input type="text" required value={hdrName} onChange={(e) => setHdrName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px]" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-on-surface">Perusahaan</label>
            <select value={hdrCompanyId} onChange={(e) => setHdrCompanyId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px]">
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-on-surface">Area</label>
            <select value={hdrAreaId} onChange={(e) => setHdrAreaId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px]">
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-on-surface">Departemen</label>
            <select value={hdrDeptId} onChange={(e) => setHdrDeptId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px]">
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium text-on-surface">Jabatan</label>
            <select value={hdrPosId} onChange={(e) => setHdrPosId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px]">
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.level})
                </option>
              ))}
            </select>
          </div>
        </form>
      </RightDrawer>

      {/* Drawer: Tambah / Ubah Butir (480px) */}
      <RightDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
        title={editingItemId ? "Ubah Butir" : "Tambah Butir"}
        description={editingItemId ? `Perbarui pengaturan butir penilaian untuk ${template.name}.` : `Tambahkan butir penilaian baru untuk ${template.name}.`}
        footer={
          <>
            <button type="button" onClick={() => setItemDrawerOpen(false)} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium transition-colors">
              Batal
            </button>
            <button type="submit" disabled={saving} form="item-form" className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed">
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </>
        }
      >
        <form id="item-form" onSubmit={handleSaveItem} className="flex flex-col gap-5">
          {/* Deskripsi */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="butir-deskripsi" className="text-[12px] font-medium text-on-surface">
              Deskripsi <span className="text-danger">*</span>
            </label>
            <input
              id="butir-deskripsi"
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Contoh: Ketepatan waktu laporan harian"
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Satuan */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="butir-satuan" className="text-[12px] font-medium text-on-surface">
              Satuan
            </label>
            <select
              id="butir-satuan"
              value={itemUnitName}
              onChange={(e) => {
                const val = e.target.value;
                setItemUnitName(val);
                if (val === "Ya/Tidak") {
                  setItemKind("Ya/Tidak");
                  setItemScoreSource("Nilai langsung");
                } else if (val === "Persen") {
                  setItemKind("Persen");
                  setItemScoreSource("Pencapaian");
                } else if (itemKind === "Ya/Tidak" || itemKind === "Persen") {
                  setItemKind("Umum");
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              {units.map((u) => (
                <option key={u.id} value={u.name}>
                  {u.name === "Persen" ? "Persen (%)" : u.name}
                </option>
              ))}
            </select>
          </div>

          {/* Target & Bobot (%) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="butir-target" className="text-[12px] font-medium text-on-surface">
                Target
              </label>
              {itemKind === "Ya/Tidak" ? (
                <input id="butir-target" type="text" value="Ya" disabled className="w-full px-3 py-2 rounded-lg border border-border bg-surface-muted text-[14px] text-on-surface-muted" />
              ) : (
                <input
                  id="butir-target"
                  type="number"
                  value={itemTarget}
                  onChange={(e) => setItemTarget(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="butir-bobot" className="text-[12px] font-medium text-on-surface">
                Bobot (%)
              </label>
              <input
                id="butir-bobot"
                type="number"
                min={1}
                max={100}
                value={itemWeight}
                onChange={(e) => setItemWeight(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <span className={`text-[12px] tabular-nums ${Number(itemWeight) > remainingWeightAvailable ? "text-danger font-medium" : "text-on-surface-muted"}`}>
                {Number(itemWeight) > remainingWeightAvailable ? `Melebihi sisa bobot tersedia (${remainingWeightAvailable})` : `Sisa bobot tersedia: ${remainingWeightAvailable}`}
              </span>
            </div>
          </div>

          {/* Jenis (segmented: Persen | Umum | Ya/Tidak) */}
          <fieldset className="flex flex-col gap-2">
            <legend className="text-[12px] font-medium text-on-surface">Jenis</legend>
            <div className="grid grid-cols-3 p-1 rounded-lg bg-surface-muted border border-border gap-1">
              {(["Persen", "Umum", "Ya/Tidak"] as const).map((k) => {
                const active = itemKind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setItemKind(k);
                      if (k === "Ya/Tidak") {
                        setItemUnitName("Ya/Tidak");
                        setItemScoreSource("Nilai langsung");
                      } else if (k === "Persen") {
                        setItemUnitName("Persen");
                        setItemScoreSource("Pencapaian");
                      } else if (itemUnitName === "Persen" || itemUnitName === "Ya/Tidak") {
                        setItemUnitName("Unit");
                      }
                    }}
                    className={`py-1.5 px-3 rounded text-[12px] font-medium text-center transition-colors ${active ? "bg-surface text-on-surface shadow-sm" : "text-on-surface-subtle hover:text-on-surface"}`}
                  >
                    {k}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Arah penilaian (radio cards) */}
          <fieldset className="flex flex-col gap-2">
            <legend className="text-[12px] font-medium text-on-surface">Arah penilaian</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`relative flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                  itemDirection === "Makin tinggi makin baik" ? "border-primary bg-primary-soft/50" : "border-border bg-surface hover:bg-surface-subtle"
                }`}
              >
                <input
                  type="radio"
                  name="arah-penilaian"
                  value="Makin tinggi makin baik"
                  checked={itemDirection === "Makin tinggi makin baik"}
                  onChange={() => setItemDirection("Makin tinggi makin baik")}
                  className="mt-0.5 text-primary border-border-strong focus:ring-primary"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-semibold leading-4 text-on-surface">Makin tinggi makin baik</span>
                  <span className="text-[12px] leading-4 text-on-surface-muted">Nilai lebih besar lebih baik</span>
                </span>
              </label>

              <label
                className={`relative flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                  itemDirection === "Makin rendah makin baik" ? "border-primary bg-primary-soft/50" : "border-border bg-surface hover:bg-surface-subtle"
                }`}
              >
                <input
                  type="radio"
                  name="arah-penilaian"
                  value="Makin rendah makin baik"
                  checked={itemDirection === "Makin rendah makin baik"}
                  onChange={() => setItemDirection("Makin rendah makin baik")}
                  className="mt-0.5 text-primary border-border-strong focus:ring-primary"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-semibold leading-4 text-on-surface">Makin rendah makin baik</span>
                  <span className="text-[12px] leading-4 text-on-surface-muted">Nilai lebih kecil lebih baik</span>
                </span>
              </label>
            </div>
          </fieldset>

          {/* Skor dihitung dari (radio cards) */}
          <fieldset className="flex flex-col gap-2">
            <legend className="text-[12px] font-medium text-on-surface">Skor dihitung dari</legend>
            <div className="flex flex-col gap-2.5">
              <label
                className={`relative flex items-start gap-2.5 p-3 rounded-lg border transition-colors ${
                  itemKind === "Ya/Tidak"
                    ? "border-border bg-surface-muted/60 opacity-60 cursor-not-allowed"
                    : itemScoreSource === "Pencapaian"
                      ? "border-primary bg-primary-soft/50 cursor-pointer"
                      : "border-border bg-surface hover:bg-surface-subtle cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name="skor-dari"
                  value="Pencapaian"
                  disabled={itemKind === "Ya/Tidak"}
                  checked={itemScoreSource === "Pencapaian"}
                  onChange={() => setItemScoreSource("Pencapaian")}
                  className="mt-0.5 text-primary border-border-strong focus:ring-primary"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-semibold text-on-surface">Persentase pencapaian terhadap target</span>
                  <span className="text-[12px] text-on-surface-muted">Skor dihitung otomatis dari rasio realisasi dibanding target.</span>
                </span>
              </label>

              <label
                className={`relative flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${itemScoreSource === "Nilai langsung" ? "border-primary bg-primary-soft/50" : "border-border bg-surface hover:bg-surface-subtle"}`}
              >
                <input
                  type="radio"
                  name="skor-dari"
                  value="Nilai langsung"
                  checked={itemScoreSource === "Nilai langsung"}
                  onChange={() => setItemScoreSource("Nilai langsung")}
                  className="mt-0.5 text-primary border-border-strong focus:ring-primary"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-semibold text-on-surface">Nilai langsung</span>
                  <span className="text-[12px] text-on-surface-muted">Skor dicocokkan langsung dengan angka realisasi yang diisi.</span>
                </span>
              </label>
            </div>
          </fieldset>

          {/* Collapsible Keterangan rumus */}
          <details open className="border border-border rounded-lg bg-surface-subtle p-3.5 group">
            <summary className="flex items-center justify-between cursor-pointer list-none text-[12px] font-medium text-on-surface">
              <span>Keterangan rumus</span>
              <ChevronDown className="w-4.5 h-4.5 text-on-surface-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="pt-3">
              <textarea
                rows={3}
                aria-label="Keterangan rumus"
                value={itemDesc}
                onChange={(e) => setItemDesc(e.target.value)}
                placeholder="Tambahkan catatan rumus atau panduan perhitungan (opsional)..."
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </details>
        </form>
      </RightDrawer>

      {/* Wide Right-Side Sheet (720px): Aturan Skor */}
      <ScoreRulesDrawer item={activeScoreRuleItem} open={Boolean(activeScoreRuleItem)} onClose={() => setScoreRuleItemId(null)} onSave={handleSaveScoreRules} />
    </AppShell>
  );
}

// useParams/useSearchParams hanya tersedia saat request, jadi wajib di dalam Suspense (cacheComponents)
export default function IndikatorDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <IndikatorDetailPageContent />
    </Suspense>
  );
}
