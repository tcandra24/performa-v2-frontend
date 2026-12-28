"use client";

import { Can } from "@/components/Can";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, ChevronDown, ChevronRight, Info, Minus, Plus, Search, UnfoldVertical, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RightDrawer } from "@/components/RightDrawer";
import { AvatarCircle } from "@/components/StatusBadge";
import { usePerforma } from "@/context/PerformaContext";
import { useOrgActions, useOrgData } from "@/hooks/use-org";
import { wouldCreateOrgCycle } from "@/lib/kpi-calc";
import type { Employee, EmployeePlacement, OrgNode } from "@/lib/types";

function NodeParentCombobox({
  inputId,
  valueNodeId,
  onChangeNodeId,
  candidateNodes,
  getAreaName,
  getDepartmentName,
  hasError,
}: {
  inputId: string;
  valueNodeId: string | null;
  onChangeNodeId: (nodeId: string | null) => void;
  candidateNodes: OrgNode[];
  getAreaName: (areaId: string) => string;
  getDepartmentName: (departmentId: string) => string;
  hasError?: boolean;
}) {
  const selectedNode = valueNodeId ? (candidateNodes.find((n) => n.id === valueNodeId) ?? null) : null;
  const selectedLabel = selectedNode ? `${selectedNode.title} — ${getAreaName(selectedNode.areaId)} — ${getDepartmentName(selectedNode.departmentId)}` : "";

  const [query, setQuery] = useState(selectedLabel);
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selectedLabel && q === selectedLabel.toLowerCase())) {
      return candidateNodes;
    }
    return candidateNodes.filter((n) => {
      const areaName = getAreaName(n.areaId).toLowerCase();
      const departmentName = getDepartmentName(n.departmentId).toLowerCase();
      return n.title.toLowerCase().includes(q) || areaName.includes(q) || departmentName.includes(q) || (n.label?.toLowerCase().includes(q) ?? false);
    });
  }, [candidateNodes, query, selectedLabel, getAreaName, getDepartmentName]);

  const handleSelect = (node: OrgNode | null) => {
    if (!node) {
      onChangeNodeId(null);
      setQuery("");
    } else {
      onChangeNodeId(node.id);
      setQuery(`${node.title} — ${getAreaName(node.areaId)} — ${getDepartmentName(node.departmentId)}`);
    }
    setOpen(false);
  };

  return (
    <div className="relative">
      <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      <input
        id={inputId}
        type="text"
        value={query}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          const val = e.target.value;
          setQuery(val);
          if (!val.trim()) {
            onChangeNodeId(null);
          }
          setOpen(true);
        }}
        placeholder="Cari node atasan (kosong = puncak)"
        className={`w-full pl-9 pr-14 py-2 rounded border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none ${hasError ? "border-danger focus:border-danger" : "border-border focus:border-primary"}`}
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
        {valueNodeId && (
          <button type="button" aria-label="Jadikan puncak struktur" onClick={() => handleSelect(null)} className="p-1 text-on-surface-muted hover:text-danger rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        <button type="button" tabIndex={-1} aria-label="Buka pilihan atasan" onClick={() => setOpen((v) => !v)} className="p-1 text-on-surface-muted hover:text-on-surface">
          <ChevronDown className={`w-4.5 h-4.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div role="listbox" className="absolute left-0 right-0 top-full mt-1 z-30 max-h-52 overflow-y-auto rounded border border-border bg-surface shadow-lg divide-y divide-border">
          <button
            type="button"
            role="option"
            aria-selected={!valueNodeId}
            onClick={() => handleSelect(null)}
            className={`w-full text-left px-3.5 py-2 flex items-center justify-between text-[13px] ${!valueNodeId ? "bg-primary-soft/60 font-medium" : "hover:bg-surface-subtle"}`}
          >
            <span className="text-on-surface-subtle">Puncak struktur (tanpa atasan)</span>
            {!valueNodeId && <Check className="w-4 h-4 text-primary" />}
          </button>
          {filtered.map((n) => {
            const isSel = n.id === valueNodeId;
            return (
              <button
                key={n.id}
                type="button"
                role="option"
                aria-selected={isSel}
                onClick={() => handleSelect(n)}
                className={`w-full text-left px-3.5 py-2 flex items-center justify-between gap-2 ${isSel ? "bg-primary-soft/60" : "hover:bg-surface-subtle"}`}
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-on-surface truncate">
                    {n.title}
                    {n.label ? ` (${n.label})` : ""}
                    {n.slotNumber > 1 ? ` #${n.slotNumber}` : ""}
                  </p>
                  <p className="text-[12px] text-on-surface-muted truncate">
                    {getAreaName(n.areaId)} — {getDepartmentName(n.departmentId)}
                  </p>
                </div>
                {isSel && <Check className="w-4 h-4 text-primary shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NewOrgNodeDrawer({ defaultCompanyId, onClose }: { defaultCompanyId: string; onClose: () => void }) {
  const { companies, areas, departments, positions, orgNodes } = useOrgData();
  const { createOrgNode } = useOrgActions();

  const [companyId, setCompanyId] = useState(defaultCompanyId);
  // Area di backend bersifat global (tidak per perusahaan)
  const companyAreas = areas;

  const [areaId, setAreaId] = useState(companyAreas[0]?.id ?? areas[0]?.id ?? "");
  const [departmentId, setDepartmentId] = useState(departments[0]?.id ?? "");
  const [positionId, setPositionId] = useState(positions[0]?.id ?? "");
  const [slotNumber, setSlotNumber] = useState<number>(1);
  const [parentNodeId, setParentNodeId] = useState<string | null>(() => orgNodes.find((n) => n.companyId === defaultCompanyId && n.active)?.id ?? null);
  const [label, setLabel] = useState("");
  const [active, setActive] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [saving, setSaving] = useState(false);

  const candidateParents = useMemo(() => orgNodes.filter((n) => n.companyId === companyId), [orgNodes, companyId]);

  const getAreaName = (id: string) => areas.find((a) => a.id === id)?.name ?? "";
  const getDepartmentName = (id: string) => departments.find((d) => d.id === id)?.name ?? "";

  const handleCompanyChange = (newCompId: string) => {
    setCompanyId(newCompId);
    setParentNodeId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createOrgNode({
      companyId,
      areaId,
      departmentId,
      positionId,
      slotNumber,
      parentNodeId,
      label,
      active,
    });
    if (!res.ok) {
      setErrorMsg(res.error || "Gagal menyimpan node.");
      return;
    }
    setSaving(false);
    onClose();
  };

  return (
    <RightDrawer
      open={true}
      onClose={onClose}
      title="Node Baru"
      description="Tambahkan posisi baru ke dalam bagan struktur."
      widthClass="w-[480px]"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium">
            Batal
          </button>
          <button type="submit" disabled={saving} form="new-node-form" className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium disabled:opacity-60 disabled:cursor-not-allowed">
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      <form id="new-node-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        {errorMsg && (
          <div role="alert" className="rounded bg-danger-soft border border-danger/30 px-4 py-3 flex items-start gap-2.5 text-on-danger-soft">
            <AlertCircle className="w-4.5 h-4.5 text-danger shrink-0 mt-0.5" />
            <span className="text-[12px] font-medium">{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="node-perusahaan" className="text-[12px] font-medium text-on-surface">
              Perusahaan
            </label>
            <select id="node-perusahaan" value={companyId} onChange={(e) => handleCompanyChange(e.target.value)} className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary">
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="node-area" className="text-[12px] font-medium text-on-surface">
              Area
            </label>
            <select id="node-area" value={areaId} onChange={(e) => setAreaId(e.target.value)} className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary">
              {(companyAreas.length > 0 ? companyAreas : areas).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="node-departemen" className="text-[12px] font-medium text-on-surface">
              Departemen
            </label>
            <select id="node-departemen" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary">
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="node-jabatan" className="text-[12px] font-medium text-on-surface">
              Jabatan
            </label>
            <select id="node-jabatan" value={positionId} onChange={(e) => setPositionId(e.target.value)} className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary">
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="node-slot" className="text-[12px] font-medium text-on-surface">
            Nomor slot
          </label>
          <input
            id="node-slot"
            type="number"
            min={1}
            value={slotNumber}
            onChange={(e) => setSlotNumber(Math.max(1, Number(e.target.value) || 1))}
            className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary"
          />
          <span className="text-[12px] text-on-surface-muted leading-4">Gunakan 2, 3, ... jika ada beberapa posisi identik, misalnya dua supervisor di departemen yang sama</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="node-atasan" className="text-[12px] font-medium text-on-surface">
            Atasan langsung
          </label>
          <NodeParentCombobox key={companyId} inputId="node-atasan" valueNodeId={parentNodeId} onChangeNodeId={setParentNodeId} candidateNodes={candidateParents} getAreaName={getAreaName} getDepartmentName={getDepartmentName} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="node-label" className="text-[12px] font-medium text-on-surface">
            Label (opsional)
          </label>
          <input
            id="node-label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Contoh: Shift A, Shift B"
            className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary"
          />
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[14px] font-semibold text-on-surface">Aktif</span>
            <span className="text-[12px] text-on-surface-muted">Node tampil pada bagan dan penempatan</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label="Status aktif node"
            onClick={() => setActive((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 ${active ? "bg-primary" : "bg-border-strong"}`}
          >
            <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface shadow transition-transform mt-0.5 ${active ? "translate-x-5.5" : "translate-x-0.5"}`} />
          </button>
        </div>
      </form>
    </RightDrawer>
  );
}

function EditOrgNodeDrawer({ node, onClose }: { node: OrgNode; onClose: () => void }) {
  const { companies, areas, departments, positions, orgNodes, placements } = useOrgData();
  const { updateOrgNode, deleteOrgNode } = useOrgActions();
  const { showToast } = usePerforma();

  const [slotNumber, setSlotNumber] = useState<number>(node.slotNumber);
  const [parentNodeId, setParentNodeId] = useState<string | null>(node.parentNodeId);
  const [label, setLabel] = useState<string>(node.label ?? "");
  const [active, setActive] = useState<boolean>(node.active);

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // alasan yang bisa diketahui di sini; riwayat penempatan dan izin menilai dicek server
  const occupantCount = placements.filter((p) => p.orgNodeId === node.id && !p.endDate).length;
  const childCount = orgNodes.filter((n) => n.parentNodeId === node.id).length;
  const deleteBlocker = occupantCount > 0 ? `Masih ada ${occupantCount} karyawan di node ini.` : childCount > 0 ? `Node ini masih memiliki ${childCount} bawahan.` : null;

  const handleDelete = async () => {
    setDeleting(true);
    const res = await deleteOrgNode(node.id);
    if (res.ok) return onClose();
    showToast(res.error || "Gagal menghapus node.", "error");
    setDeleting(false);
    setConfirmDelete(false);
  };

  const companyName = companies.find((c) => c.id === node.companyId)?.name ?? "";
  const areaName = areas.find((a) => a.id === node.areaId)?.name ?? "";
  const deptName = departments.find((d) => d.id === node.departmentId)?.name ?? "";
  const posName = positions.find((p) => p.id === node.positionId)?.name ?? node.title;

  const getAreaName = (id: string) => areas.find((a) => a.id === id)?.name ?? "";
  const getDepartmentName = (id: string) => departments.find((d) => d.id === id)?.name ?? "";

  const candidateParents = useMemo(() => orgNodes.filter((n) => n.companyId === node.companyId), [orgNodes, node.companyId]);

  const hasCycle = useMemo(() => wouldCreateOrgCycle(orgNodes, node.id, parentNodeId), [orgNodes, node.id, parentNodeId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasCycle) return;
    setSaving(true);
    const res = await updateOrgNode(node.id, {
      slotNumber,
      parentNodeId,
      label,
      active,
    });
    if (res.ok) onClose();
    else showToast(res.error || "Gagal menyimpan node.", "error"); // mis. node masih punya karyawan aktif

    setSaving(false);
  };

  return (
    <RightDrawer
      open={true}
      onClose={onClose}
      title="Ubah Node"
      description={`${node.title} — ${areaName}`}
      widthClass="w-[480px]"
      footer={
        <>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded bg-surface border border-border hover:bg-surface-subtle text-on-surface text-[14px] font-medium">
            Batal
          </button>
          <button type="submit" form="edit-node-form" disabled={hasCycle || saving} className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium disabled:opacity-50 disabled:cursor-not-allowed">
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      <form id="edit-node-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        {hasCycle && (
          <div role="alert" className="rounded bg-danger-soft border border-danger/30 px-4 py-3 flex items-start gap-2.5 text-on-danger-soft">
            <AlertCircle className="w-4.5 h-4.5 text-danger shrink-0 mt-0.5" />
            <span className="text-[12px] font-medium">Hierarki atasan membentuk siklus.</span>
          </div>
        )}

        <div className="rounded bg-info-soft border border-info/20 px-4 py-3 flex items-start gap-2.5 text-on-info-soft">
          <Info className="w-4.5 h-4.5 text-info shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[12px] leading-4">Identitas node tidak bisa diubah. Buat node baru lalu pindahkan karyawan.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-node-perusahaan" className="text-[12px] font-medium text-on-surface-muted">
              Perusahaan
            </label>
            <select id="edit-node-perusahaan" disabled value={node.companyId} className="w-full px-3 py-2 rounded border border-border bg-surface-muted text-[14px] text-on-surface-muted cursor-not-allowed">
              <option value={node.companyId}>{companyName}</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-node-area" className="text-[12px] font-medium text-on-surface-muted">
              Area
            </label>
            <select id="edit-node-area" disabled value={node.areaId} className="w-full px-3 py-2 rounded border border-border bg-surface-muted text-[14px] text-on-surface-muted cursor-not-allowed">
              <option value={node.areaId}>{areaName}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-node-departemen" className="text-[12px] font-medium text-on-surface-muted">
              Departemen
            </label>
            <select id="edit-node-departemen" disabled value={node.departmentId} className="w-full px-3 py-2 rounded border border-border bg-surface-muted text-[14px] text-on-surface-muted cursor-not-allowed">
              <option value={node.departmentId}>{deptName}</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-node-jabatan" className="text-[12px] font-medium text-on-surface-muted">
              Jabatan
            </label>
            <select id="edit-node-jabatan" disabled value={node.positionId} className="w-full px-3 py-2 rounded border border-border bg-surface-muted text-[14px] text-on-surface-muted cursor-not-allowed">
              <option value={node.positionId}>{posName}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-node-slot" className="text-[12px] font-medium text-on-surface">
            Nomor slot
          </label>
          <input
            id="edit-node-slot"
            type="number"
            min={1}
            value={slotNumber}
            onChange={(e) => setSlotNumber(Math.max(1, Number(e.target.value) || 1))}
            className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-node-atasan" className="text-[12px] font-medium text-on-surface">
            Atasan langsung
          </label>
          <NodeParentCombobox inputId="edit-node-atasan" valueNodeId={parentNodeId} onChangeNodeId={setParentNodeId} candidateNodes={candidateParents} getAreaName={getAreaName} getDepartmentName={getDepartmentName} hasError={hasCycle} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-node-label" className="text-[12px] font-medium text-on-surface">
            Label (opsional)
          </label>
          <input
            id="edit-node-label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Contoh: Shift A, Shift B"
            className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-primary"
          />
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[14px] font-semibold text-on-surface">Aktif</span>
            <span className="text-[12px] text-on-surface-muted">Node tampil pada bagan dan penempatan</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label="Status aktif node"
            onClick={() => setActive((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 ${active ? "bg-primary" : "bg-border-strong"}`}
          >
            <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface shadow transition-transform mt-0.5 ${active ? "translate-x-5.5" : "translate-x-0.5"}`} />
          </button>
        </div>
      </form>

      <div className="mt-6 pt-4 border-t border-border flex flex-col gap-2.5">
        <span className="text-[14px] font-semibold text-on-surface">Hapus node</span>
        <p className="text-[12px] text-on-surface-muted">{deleteBlocker ?? "Node dihapus permanen. Node yang pernah ditempati karyawan tidak bisa dihapus, cukup dinonaktifkan."}</p>
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-danger">Yakin hapus node ini?</span>
            <button type="button" disabled={deleting} onClick={handleDelete} className="px-3 py-1.5 rounded bg-danger hover:bg-danger/90 text-on-danger text-[13px] font-medium disabled:opacity-60">
              {deleting ? "Menghapus..." : "Ya, hapus"}
            </button>
            <button type="button" disabled={deleting} onClick={() => setConfirmDelete(false)} className="px-3 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle text-on-surface text-[13px] font-medium">
              Batal
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!!deleteBlocker}
            onClick={() => setConfirmDelete(true)}
            className="self-start px-3 py-1.5 rounded border border-danger/40 text-danger hover:bg-danger-soft/50 text-[13px] font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Hapus node
          </button>
        )}
      </div>
    </RightDrawer>
  );
}

function OrgTreeBranch({
  node,
  childrenMap,
  deptMap,
  areaMap,
  assignedMap,
  collapsedIds,
  editingNodeId,
  onToggleCollapse,
  onEdit,
}: {
  node: OrgNode;
  childrenMap: Map<string, OrgNode[]>;
  deptMap: Map<string, string>;
  areaMap: Map<string, string>;
  assignedMap: Map<string, { employee: Employee; placement: EmployeePlacement }[]>;
  collapsedIds: Set<string>;
  editingNodeId: string | null;
  onToggleCollapse: (id: string) => void;
  onEdit: (node: OrgNode) => void;
}) {
  const children = childrenMap.get(node.id) ?? [];
  const isCollapsed = collapsedIds.has(node.id);
  const assigned = assignedMap.get(node.id) ?? [];
  const deptName = deptMap.get(node.departmentId) ?? "";
  const areaName = areaMap.get(node.areaId) ?? "";
  const isHighlighted = editingNodeId === node.id;

  return (
    <div className="flex flex-col items-center">
      <article className={`w-55 bg-surface border rounded-md p-4 card-shadow flex flex-col gap-3 transition-colors ${isHighlighted ? "border-primary ring-2 ring-primary/15" : "border-border"} ${!node.active ? "opacity-75" : ""}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="text-[14px] font-semibold text-on-surface leading-5">
              {node.title}
              {node.slotNumber > 1 ? ` #${node.slotNumber}` : ""}
            </h2>
            <p className="text-[12px] text-on-surface-muted leading-4">{deptName}</p>
            <p className="text-[12px] text-on-surface-muted leading-4">{areaName}</p>
          </div>
          <span title={node.active ? "Aktif" : "Nonaktif"} className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1 ${node.active ? "bg-success" : "bg-on-surface-muted"}`} />
        </div>

        {(node.label || !node.active) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {node.label && <span className="inline-block px-2 py-0.5 rounded-full bg-accent/20 text-on-accent text-[11px] font-semibold">{node.label}</span>}
            {!node.active && <span className="inline-block px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-medium">Nonaktif</span>}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          {assigned.length === 0 ? (
            <span className="text-[12px] text-on-surface-muted">Belum ada karyawan</span>
          ) : (
            assigned.map(({ employee, placement }) => (
              <Link key={placement.id} href={`/master/employees/${employee.id}`} className="flex items-center gap-2 group min-w-0">
                <AvatarCircle initials={employee.initials} tone={employee.avatarTone} size="sm" />
                <span className="text-[12px] text-on-surface group-hover:text-primary truncate transition-colors">
                  {employee.name}
                  {placement.type === "rangkap" ? " (Rangkap)" : ""}
                </span>
              </Link>
            ))
          )}
        </div>

        <div className="pt-2 border-t border-border flex items-center justify-between">
          {children.length > 0 ? (
            <button type="button" onClick={() => onToggleCollapse(node.id)} aria-expanded={!isCollapsed} className="inline-flex items-center gap-1 text-[12px] font-medium text-on-surface-muted hover:text-on-surface tabular-nums">
              {isCollapsed ? <ChevronRight className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
              <span>{children.length}</span>
            </button>
          ) : (
            <span className="text-[12px] text-on-surface-muted">0 bawahan</span>
          )}

          <Can permission="org.manage">
            <button type="button" onClick={() => onEdit(node)} className="text-[12px] font-medium text-primary hover:text-primary-hover">
              Ubah
            </button>
          </Can>
        </div>
      </article>

      {children.length > 0 && !isCollapsed && (
        <>
          <div className="w-0.5 h-6 bg-border-strong" aria-hidden="true" />
          <div className="flex items-start justify-center">
            {children.map((child, idx) => (
              <div key={child.id} className="relative flex flex-col items-center px-4">
                {children.length > 1 && idx > 0 && <div className="absolute top-0 left-0 right-1/2 h-0.5 bg-border-strong" aria-hidden="true" />}
                {children.length > 1 && idx < children.length - 1 && <div className="absolute top-0 left-1/2 right-0 h-0.5 bg-border-strong" aria-hidden="true" />}
                <div className="w-0.5 h-6 bg-border-strong" aria-hidden="true" />
                <OrgTreeBranch node={child} childrenMap={childrenMap} deptMap={deptMap} areaMap={areaMap} assignedMap={assignedMap} collapsedIds={collapsedIds} editingNodeId={editingNodeId} onToggleCollapse={onToggleCollapse} onEdit={onEdit} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function BaganStrukturPage() {
  const { companies, areas, departments, employees, orgNodes, placements, loading, error } = useOrgData();

  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(() => companies[0]?.id ?? "comp-1");
  const [showInactive, setShowInactive] = useState(false);
  const [viewMode, setViewMode] = useState<"bagan" | "tabel">("bagan");
  const [zoom, setZoom] = useState(100);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [newNodeOpen, setNewNodeOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<OrgNode | null>(null);

  const activeCompanyId = companies.some((c) => c.id === selectedCompanyId) ? selectedCompanyId : (companies[0]?.id ?? "");

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments]);
  const areaMap = useMemo(() => new Map(areas.map((a) => [a.id, a.name])), [areas]);
  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);

  const visibleNodes = useMemo(() => orgNodes.filter((n) => n.companyId === activeCompanyId && (showInactive || n.active)), [orgNodes, activeCompanyId, showInactive]);

  const visibleIdSet = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const childrenMap = useMemo(() => {
    const map = new Map<string, OrgNode[]>();
    visibleNodes.forEach((n) => {
      if (n.parentNodeId && visibleIdSet.has(n.parentNodeId)) {
        const arr = map.get(n.parentNodeId) ?? [];
        arr.push(n);
        map.set(n.parentNodeId, arr);
      }
    });
    return map;
  }, [visibleNodes, visibleIdSet]);

  const rootNodes = useMemo(() => visibleNodes.filter((n) => !n.parentNodeId || !visibleIdSet.has(n.parentNodeId)), [visibleNodes, visibleIdSet]);

  const assignedMap = useMemo(() => {
    const map = new Map<string, { employee: Employee; placement: EmployeePlacement }[]>();
    placements.forEach((plc) => {
      if (plc.endDate) return;
      const emp = empMap.get(plc.employeeId);
      if (!emp) return;
      const list = map.get(plc.orgNodeId) ?? [];
      list.push({ employee: emp, placement: plc });
      map.set(plc.orgNodeId, list);
    });
    return map;
  }, [placements, empMap]);

  const toggleCollapse = (nodeId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const allCollapsed = collapsedIds.size > 0;
  const handleToggleExpandAll = () => {
    if (allCollapsed) {
      setCollapsedIds(new Set());
    } else {
      const parentIds = new Set<string>();
      childrenMap.forEach((_, parentId) => parentIds.add(parentId));
      setCollapsedIds(parentIds);
    }
  };

  if (loading || error) {
    return (
      <AppShell breadcrumbs={[{ label: "Bagan Struktur" }]}>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full">
          {error ? (
            <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
              Gagal memuat struktur organisasi: {error}
            </div>
          ) : (
            <p role="status" className="text-[14px] text-on-surface-muted">
              Memuat struktur organisasi...
            </p>
          )}
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell breadcrumbs={[{ label: "Struktur Organisasi" }, { label: "Bagan Struktur" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 w-full">
        {/* Page Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-[-0.3px] text-on-surface">Bagan Struktur</h1>
            <p className="text-[14px] text-on-surface-muted">Hierarki jabatan. Siapa berada di bawah siapa.</p>
          </div>
          <Can permission="org.manage">
            <button
              type="button"
              onClick={() => setNewNodeOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors"
            >
              <Plus className="w-4.5 h-4.5" aria-hidden="true" />
              <span>Node Baru</span>
            </button>
          </Can>
        </header>

        {/* Toolbar */}
        <section className="bg-surface border border-border rounded-md p-3.5 card-shadow flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4 w-full lg:w-auto">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 w-full sm:w-auto">
              <label htmlFor="org-company" className="text-[12px] font-medium text-on-surface-subtle shrink-0">
                Perusahaan
              </label>
              <select
                id="org-company"
                value={activeCompanyId}
                onChange={(e) => {
                  setSelectedCompanyId(e.target.value);
                  setCollapsedIds(new Set());
                  setEditingNode(null);
                }}
                className="w-full sm:w-auto rounded border border-border bg-surface px-3 py-1.5 text-[14px] text-on-surface focus:outline-none focus:border-primary"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="rounded border-border-strong text-primary focus:ring-primary" />
              <span className="text-[12px] font-medium text-on-surface-subtle">Tampilkan nonaktif</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3 w-full lg:w-auto">
            {/* Segmented Switch: Bagan | Tabel */}
            <div className="inline-flex p-1 rounded bg-surface-muted border border-border gap-1">
              <button
                type="button"
                aria-pressed={viewMode === "bagan"}
                onClick={() => setViewMode("bagan")}
                className={`px-3 py-1 rounded-sm text-[12px] font-medium transition-colors ${viewMode === "bagan" ? "bg-surface text-on-surface shadow-sm" : "text-on-surface-subtle hover:text-on-surface"}`}
              >
                Bagan
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "tabel"}
                onClick={() => setViewMode("tabel")}
                className={`px-3 py-1 rounded-sm text-[12px] font-medium transition-colors ${viewMode === "tabel" ? "bg-surface text-on-surface shadow-sm" : "text-on-surface-subtle hover:text-on-surface"}`}
              >
                Tabel
              </button>
            </div>

            {viewMode === "bagan" && (
              <>
                {/* Zoom Controls */}
                <div className="inline-flex items-center rounded border border-border bg-surface">
                  <button
                    type="button"
                    aria-label="Perkecil"
                    disabled={zoom <= 60}
                    onClick={() => setZoom((z) => Math.max(60, z - 10))}
                    className="w-8 h-8 inline-flex items-center justify-center text-on-surface-subtle hover:bg-surface-subtle disabled:opacity-40"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="px-2.5 text-[12px] font-medium text-on-surface tabular-nums border-x border-border">{zoom}%</span>
                  <button
                    type="button"
                    aria-label="Perbesar"
                    disabled={zoom >= 130}
                    onClick={() => setZoom((z) => Math.min(130, z + 10))}
                    className="w-8 h-8 inline-flex items-center justify-center text-on-surface-subtle hover:bg-surface-subtle disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <button type="button" onClick={handleToggleExpandAll} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle text-on-surface text-[12px] font-medium">
                  <UnfoldVertical className="w-4 h-4" aria-hidden="true" />
                  <span>{allCollapsed ? "Perluas semua" : "Ciutkan semua"}</span>
                </button>
              </>
            )}
          </div>
        </section>

        {viewMode === "bagan" ? (
          /* Dotted Org Chart Canvas */
          <section aria-label="Diagram hierarki organisasi" className="bg-surface-subtle border border-border rounded-md p-4 sm:p-8 org-canvas-dots overflow-x-auto min-h-105 sm:min-h-[135 flex">
            {rootNodes.length === 0 ? (
              <div className="m-auto text-center flex flex-col items-center gap-2">
                <p className="text-[14px] font-medium text-on-surface">Belum ada node struktur untuk perusahaan ini.</p>
                <p className="text-[12px] text-on-surface-muted">Klik &ldquo;Node Baru&rdquo; untuk mulai menyusun hierarki jabatan.</p>
              </div>
            ) : (
              <div
                style={{
                  transform: `scale(${zoom / 100})`,
                  transformOrigin: "top center",
                }}
                className="w-max mx-auto flex items-start justify-center gap-10 transition-transform duration-150"
              >
                {rootNodes.map((root) => (
                  <OrgTreeBranch
                    key={root.id}
                    node={root}
                    childrenMap={childrenMap}
                    deptMap={deptMap}
                    areaMap={areaMap}
                    assignedMap={assignedMap}
                    collapsedIds={collapsedIds}
                    editingNodeId={editingNode?.id ?? null}
                    onToggleCollapse={toggleCollapse}
                    onEdit={setEditingNode}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          /* Table View */
          <section className="bg-surface border border-border rounded-md card-shadow overflow-hidden">
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-border">
              {visibleNodes.length === 0 ? (
                <div className="px-4 py-10 text-center text-[14px] text-on-surface-muted">Tidak ada node struktur pada perusahaan ini.</div>
              ) : (
                visibleNodes.map((node) => {
                  const parent = node.parentNodeId ? orgNodes.find((n) => n.id === node.parentNodeId) : null;
                  const assigned = assignedMap.get(node.id) ?? [];

                  return (
                    <article key={node.id} className={`p-4 flex flex-col gap-2.5 ${editingNode?.id === node.id ? "bg-primary-soft/20" : ""}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h2 className="text-[15px] font-semibold text-on-surface">
                              {node.title}
                              {node.slotNumber > 1 ? ` #${node.slotNumber}` : ""}
                            </h2>
                            {node.label && <span className="px-2 py-0.5 rounded-full bg-accent/20 text-on-accent text-[11px] font-semibold">{node.label}</span>}
                          </div>
                          <p className="text-[12px] text-on-surface-muted">{deptMap.get(node.departmentId) ?? "—"}</p>
                          <p className="text-[12px] text-on-surface-muted">{areaMap.get(node.areaId) ?? "—"}</p>
                        </div>
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${node.active ? "bg-success-soft text-on-success-soft" : "bg-surface-muted text-on-surface-subtle"}`}>
                          {node.active ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>

                      <p className="text-[12px] text-on-surface-subtle">
                        <span className="text-on-surface-muted">Atasan: </span>
                        {parent ? `${parent.title} (${areaMap.get(parent.areaId) ?? ""})` : "Puncak Struktur"}
                      </p>

                      {assigned.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          {assigned.map(({ employee, placement }) => (
                            <Link key={placement.id} href={`/master/employees/${employee.id}`} className="inline-flex items-center gap-1.5 text-[12px] text-on-surface hover:text-primary">
                              <AvatarCircle initials={employee.initials} tone={employee.avatarTone} size="sm" />
                              <span>{employee.name}</span>
                            </Link>
                          ))}
                        </div>
                      )}

                      <div className="flex justify-end pt-2 border-t border-border">
                        <Can permission="org.manage">
                          <button type="button" onClick={() => setEditingNode(node)} className="px-3 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle text-[12px] font-medium text-primary">
                            Ubah Node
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
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                      Jabatan / Posisi
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                      Departemen
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                      Area
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                      Atasan langsung
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                      Karyawan
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted text-right">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleNodes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-[14px] text-on-surface-muted">
                        Tidak ada node struktur pada perusahaan ini.
                      </td>
                    </tr>
                  ) : (
                    visibleNodes.map((node) => {
                      const parent = node.parentNodeId ? orgNodes.find((n) => n.id === node.parentNodeId) : null;
                      const assigned = assignedMap.get(node.id) ?? [];

                      return (
                        <tr key={node.id} className={`hover:bg-surface-subtle transition-colors ${editingNode?.id === node.id ? "bg-primary-soft/20" : ""}`}>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="text-[14px] font-semibold text-on-surface">
                                {node.title}
                                {node.slotNumber > 1 ? ` #${node.slotNumber}` : ""}
                              </span>
                              {node.label && <span className="px-2 py-0.5 rounded-full bg-accent/20 text-on-accent text-[11px] font-semibold">{node.label}</span>}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{deptMap.get(node.departmentId) ?? "—"}</td>
                          <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{areaMap.get(node.areaId) ?? "—"}</td>
                          <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle whitespace-nowrap">{parent ? `${parent.title} (${areaMap.get(parent.areaId) ?? ""})` : "Puncak Struktur"}</td>
                          <td className="px-5 py-3.5">
                            {assigned.length === 0 ? (
                              <span className="text-[12px] text-on-surface-muted">Belum ada</span>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                {assigned.map(({ employee, placement }) => (
                                  <Link key={placement.id} href={`/master/employees/${employee.id}`} className="inline-flex items-center gap-1.5 text-[12px] text-on-surface hover:text-primary">
                                    <AvatarCircle initials={employee.initials} tone={employee.avatarTone} size="sm" />
                                    <span>{employee.name}</span>
                                  </Link>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-medium ${node.active ? "bg-success-soft text-on-success-soft" : "bg-surface-muted text-on-surface-subtle"}`}>
                              {node.active ? "Aktif" : "Nonaktif"}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <Can permission="org.manage">
                              <button type="button" onClick={() => setEditingNode(node)} className="text-[12px] font-medium text-primary hover:text-primary-hover">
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
        )}
      </main>

      {newNodeOpen && <NewOrgNodeDrawer defaultCompanyId={activeCompanyId} onClose={() => setNewNodeOpen(false)} />}

      {editingNode && <EditOrgNodeDrawer key={editingNode.id} node={editingNode} onClose={() => setEditingNode(null)} />}
    </AppShell>
  );
}
