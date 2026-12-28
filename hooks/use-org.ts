"use client";

import { useMemo } from "react";
import { useQueries, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api";
import { fetchAll } from "@/lib/api/master";
import { buildOrgData, mapPlacement, type ApiEmployee, type ApiOrgNode, type ApiPlacement, type ApiTreeNode } from "@/lib/api/org";
import { usePerforma } from "@/context/PerformaContext";
import { areaHooks, companyHooks, departmentHooks, positionHooks } from "@/hooks/use-master";
import { errorMessage } from "@/lib/errors";
import { qk } from "@/lib/query-keys";
import type { EmployeePlacement, EmploymentType, PlacementType } from "@/lib/types";

export interface ActionResult {
  ok: boolean;
  error?: string;
}
export interface EmployeeProfileInput {
  name: string;
  active: boolean;
  nik?: string;
  email?: string;
  employmentType?: EmploymentType;
}

// ---------------------------------------------------------------- data
const combineTrees = (results: UseQueryResult<ApiTreeNode[], Error>[]) => ({
  data: results.map((r) => r.data),
  isPending: results.some((r) => r.isPending),
  error: results.find((r) => r.error)?.error ?? null,
});

/**
 * Data organisasi untuk halaman master/karyawan dan bagan struktur, dengan bentuk
 * yang sama seperti context lama: companies, areas, departments, positions,
 * employees, orgNodes, placements (aktif).
 */
export function useOrgData() {
  const companiesQ = companyHooks.useList();
  const areasQ = areaHooks.useList();
  const departmentsQ = departmentHooks.useList();
  const positionsQ = positionHooks.useList();

  const nodesQ = useQuery<ApiOrgNode[], ApiError>({
    queryKey: qk.master("org-nodes"),
    queryFn: () => fetchAll<ApiOrgNode>("/master/org-nodes"),
    staleTime: 30_000,
  });
  const employeesQ = useQuery<ApiEmployee[], ApiError>({
    queryKey: qk.master("employees"),
    queryFn: () => fetchAll<ApiEmployee>("/master/employees"),
    staleTime: 30_000,
  });

  // pohon struktur per perusahaan -> siapa menempati node mana
  const trees = useQueries({
    queries: (companiesQ.data ?? []).map((c) => ({
      queryKey: qk.master("org-tree", { companyId: c.id }),
      queryFn: async () =>
        (
          await api<{ data: ApiTreeNode[] }>("/master/org-nodes/tree", {
            query: { company_id: c.id, include_inactive: 1 },
          })
        ).data,
      staleTime: 30_000,
    })),
    combine: combineTrees,
  });

  const derived = useMemo(
    () =>
      buildOrgData({
        nodes: nodesQ.data ?? [],
        employees: employeesQ.data ?? [],
        trees: trees.data.filter((t): t is ApiTreeNode[] => Array.isArray(t)),
      }),
    [nodesQ.data, employeesQ.data, trees.data],
  );

  const loading = companiesQ.isPending || areasQ.isPending || departmentsQ.isPending || positionsQ.isPending || nodesQ.isPending || employeesQ.isPending || trees.isPending;

  const firstError = companiesQ.error ?? areasQ.error ?? departmentsQ.error ?? positionsQ.error ?? nodesQ.error ?? employeesQ.error ?? trees.error;

  return {
    companies: companiesQ.data ?? EMPTY_COMPANIES,
    areas: areasQ.data ?? EMPTY_AREAS,
    departments: departmentsQ.data ?? EMPTY_DEPARTMENTS,
    positions: positionsQ.data ?? EMPTY_POSITIONS,
    employees: derived.employees,
    orgNodes: derived.orgNodes,
    placements: derived.placements,
    loading,
    error: firstError ? errorMessage(firstError) : null,
  };
}

// referensi kosong yang stabil agar useMemo di halaman tidak berulang saat loading
const EMPTY_COMPANIES: NonNullable<ReturnType<typeof companyHooks.useList>["data"]> = [];
const EMPTY_AREAS: NonNullable<ReturnType<typeof areaHooks.useList>["data"]> = [];
const EMPTY_DEPARTMENTS: NonNullable<ReturnType<typeof departmentHooks.useList>["data"]> = [];
const EMPTY_POSITIONS: NonNullable<ReturnType<typeof positionHooks.useList>["data"]> = [];

/** Riwayat penempatan LENGKAP satu karyawan (termasuk yang sudah berakhir). */
export function useEmployeePlacements(employeeId: string | undefined) {
  return useQuery<EmployeePlacement[], ApiError>({
    queryKey: qk.master("employee-placements", { employeeId }),
    queryFn: async () => (await api<{ data: ApiPlacement[] }>(`/master/employees/${employeeId}/placements`)).data.map(mapPlacement),
    enabled: !!employeeId,
  });
}

// ---------------------------------------------------------------- aksi
/**
 * Aksi tulis dengan nama dan bentuk hasil yang sama seperti context lama,
 * tetapi async. Hasil {ok, error} dipakai drawer untuk menampilkan error di form.
 */
export function useOrgActions() {
  const qc = useQueryClient();
  const { showToast } = usePerforma();
  const refresh = () => qc.invalidateQueries({ queryKey: ["master"] });

  const guard = async (fn: () => Promise<void>, fallback: string): Promise<ActionResult> => {
    try {
      await fn();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: errorMessage(e, fallback) };
    }
  };

  const createEmployeeWithPlacement = (input: { name: string; orgNodeId: string; startDate: string; active: boolean; nik?: string; email?: string; employmentType?: EmploymentType }) => {
    const name = input.name.trim();
    if (!name) return Promise.resolve<ActionResult>({ ok: false, error: "Nama lengkap wajib diisi." });
    if (!input.orgNodeId) return Promise.resolve<ActionResult>({ ok: false, error: "Posisi pada struktur wajib dipilih." });

    return guard(async () => {
      await api("/master/employees", {
        method: "POST",
        body: {
          name,
          org_node_id: input.orgNodeId,
          start_date: input.startDate || undefined,
          is_active: input.active,
          nik: input.nik?.trim() || null,
          email: input.email?.trim() || null,
          employment_type: input.employmentType || null,
        },
      });
      await refresh();
      showToast(`Karyawan ${name} berhasil ditambahkan.`);
    }, "Gagal menyimpan karyawan.");
  };

  const updateEmployeeProfile = (employeeId: string, input: EmployeeProfileInput) =>
    guard(async () => {
      const name = input.name.trim();
      await api(`/master/employees/${employeeId}`, {
        method: "PATCH",
        body: {
          name,
          is_active: input.active,
          ...(input.nik !== undefined && { nik: input.nik.trim() || null }),
          ...(input.email !== undefined && { email: input.email.trim() || null }),
          ...(input.employmentType !== undefined && { employment_type: input.employmentType || null }),
        },
      });
      await refresh();
      showToast(`Data karyawan ${name} berhasil diperbarui.`);
    }, "Gagal memperbarui karyawan.");

  const deleteEmployee = async (employeeId: string): Promise<void> => {
    try {
      await api(`/master/employees/${employeeId}`, { method: "DELETE" });
      await refresh();
      showToast("Data karyawan telah dihapus.", "info");
    } catch (e) {
      showToast(errorMessage(e, "Karyawan tidak bisa dihapus."), "error");
    }
  };

  const addEmployeePlacement = (input: { employeeId: string; orgNodeId: string; type: PlacementType; startDate: string; endDate: string | null }) =>
    guard(async () => {
      await api(`/master/employees/${input.employeeId}/placements`, {
        method: "POST",
        body: {
          org_node_id: input.orgNodeId,
          is_primary: input.type === "utama",
          start_date: input.startDate || undefined,
          end_date: input.endDate || null,
        },
      });
      await refresh();
      showToast("Penempatan baru berhasil ditambahkan.");
    }, "Gagal menyimpan penempatan.");

  const updatePlacementDates = (placementId: string, startDate: string, endDate: string | null) =>
    guard(async () => {
      await api(`/master/placements/${placementId}`, {
        method: "PATCH",
        body: { start_date: startDate, end_date: endDate || null },
      });
      await refresh();
      showToast("Tanggal penempatan berhasil diperbarui.");
    }, "Gagal memperbarui tanggal penempatan.");

  const deletePlacement = async (placementId: string): Promise<void> => {
    try {
      await api(`/master/placements/${placementId}`, { method: "DELETE" });
      await refresh();
      showToast("Riwayat penempatan dihapus.", "info");
    } catch (e) {
      showToast(errorMessage(e, "Penempatan tidak bisa dihapus."), "error");
    }
  };

  const createOrgNode = (input: { companyId: string; areaId: string; departmentId: string; positionId: string; slotNumber: number; parentNodeId: string | null; label?: string; active: boolean }) =>
    guard(async () => {
      const res = await api<{ data: { position?: { name: string } } }>("/master/org-nodes", {
        method: "POST",
        body: {
          company_id: input.companyId,
          branch_id: input.areaId,
          department_id: input.departmentId,
          position_id: input.positionId,
          slot: Math.max(1, input.slotNumber || 1),
          parent_id: input.parentNodeId || null,
          name: input.label?.trim() || null,
          is_active: input.active,
        },
      });
      await refresh();
      showToast(`Node "${res.data.position?.name ?? "baru"}" berhasil ditambahkan.`);
    }, "Gagal menyimpan node.");

  const updateOrgNode = (nodeId: string, input: { slotNumber: number; parentNodeId: string | null; label?: string; active: boolean }) =>
    guard(async () => {
      await api(`/master/org-nodes/${nodeId}`, {
        method: "PATCH",
        body: {
          slot: Math.max(1, input.slotNumber || 1),
          parent_id: input.parentNodeId || null,
          name: input.label?.trim() || null,
          is_active: input.active,
        },
      });
      await refresh();
      showToast("Node struktur berhasil diperbarui.");
    }, "Gagal memperbarui node.");

  const deleteOrgNode = (nodeId: string) =>
    guard(async () => {
      await api(`/master/org-nodes/${nodeId}`, { method: "DELETE" });
      await refresh();
      showToast("Node struktur berhasil dihapus.");
    }, "Gagal menghapus node.");

  return {
    createEmployeeWithPlacement,
    updateEmployeeProfile,
    deleteEmployee,
    addEmployeePlacement,
    updatePlacementDates,
    deletePlacement,
    createOrgNode,
    updateOrgNode,
    deleteOrgNode,
  };
}
