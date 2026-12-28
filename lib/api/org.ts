import type { Employee, EmployeePlacement, OrgNode, EmploymentType } from "@/lib/types";
import type { ApiMaster } from "@/lib/api/master";

// ---------- Bentuk respons backend ----------
export interface ApiOrgNode {
  id: string;
  company_id: string;
  branch_id: string;
  department_id: string;
  position_id: string;
  slot: number;
  parent_id: string | null;
  name: string | null;
  is_active: boolean;
  company?: ApiMaster;
  branch?: ApiMaster;
  department?: ApiMaster;
  position?: ApiMaster;
}

export interface ApiEmployee {
  /** hanya dikirim bila with_account=1 */
  account_id?: string | null;
  id: string;
  name: string;
  nik: string | null;
  email: string | null;
  employment_type: EmploymentType;
  is_active: boolean;
  company_id: string;
  branch_id: string;
  department_id: string;
  position_id: string;
  company?: ApiMaster;
  branch?: ApiMaster;
  department?: ApiMaster;
  position?: ApiMaster;
}

export interface TreeEmployee {
  id: string;
  name: string | null;
  is_primary: boolean;
}

export interface ApiTreeNode {
  id: string;
  name: string | null;
  slot: number;
  is_active: boolean;
  employees: TreeEmployee[];
  children: ApiTreeNode[];
}

export interface ApiPlacement {
  id: string;
  employee_id: string;
  org_node_id: string;
  is_primary: boolean;
  start_date: string;
  end_date: string | null;
  org_node?: ApiOrgNode;
}

// ---------- Pemetaan ----------
const TONES: Employee["avatarTone"][] = ["primary", "info", "success", "warning"];

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("") || "KR";

/** Warna avatar stabil per karyawan (berdasarkan id), tidak berubah antar render. */
export function avatarToneOf(id: string): Employee["avatarTone"] {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length];
}

export const mapOrgNode = (n: ApiOrgNode): OrgNode => ({
  id: n.id,
  companyId: n.company_id,
  areaId: n.branch_id,
  departmentId: n.department_id,
  positionId: n.position_id,
  title: n.position?.name ?? "",
  slotNumber: n.slot,
  parentNodeId: n.parent_id,
  label: n.name ?? undefined,
  active: n.is_active,
});

export const mapEmployee = (e: ApiEmployee, managerId: string | null): Employee => ({
  id: e.id,
  nik: e.nik ?? "",
  name: e.name,
  initials: initialsOf(e.name),
  email: e.email ?? "",
  employmentType: e.employment_type ?? "",
  positionId: e.position_id,
  positionName: e.position?.level || e.position?.name || "",
  departmentId: e.department_id,
  departmentName: e.department?.name ?? "",
  areaId: e.branch_id,
  areaName: e.branch?.name ?? "",
  companyId: e.company_id,
  managerId,
  avatarTone: avatarToneOf(e.id),
  active: e.is_active,
});

/** Penempatan sungguhan (riwayat per karyawan) dari /master/employees/{id}/placements. */
export const mapPlacement = (p: ApiPlacement): EmployeePlacement => {
  const o = p.org_node;
  return {
    id: p.id,
    employeeId: p.employee_id,
    orgNodeId: p.org_node_id,
    positionId: o?.position_id ?? "",
    positionTitle: o?.position?.name ?? "",
    departmentId: o?.department_id ?? "",
    departmentName: o?.department?.name ?? "",
    areaId: o?.branch_id ?? "",
    areaName: o?.branch?.name ?? "",
    companyId: o?.company_id ?? "",
    type: p.is_primary ? "utama" : "rangkap",
    startDate: p.start_date,
    endDate: p.end_date,
  };
};

// ---------- Gabungan: node + karyawan + penempatan aktif + atasan ----------
export interface OrgData {
  orgNodes: OrgNode[];
  employees: Employee[];
  /** Hanya penempatan AKTIF (dari pohon struktur); riwayat lengkap lewat useEmployeePlacements. */
  placements: EmployeePlacement[];
}

export function buildOrgData(input: { nodes: ApiOrgNode[]; employees: ApiEmployee[]; trees: ApiTreeNode[][] }): OrgData {
  // node -> karyawan yang sedang menempati (dari pohon struktur per perusahaan)
  const nodeEmployees = new Map<string, TreeEmployee[]>();
  const walk = (list: ApiTreeNode[]) => {
    list.forEach((n) => {
      nodeEmployees.set(n.id, n.employees ?? []);
      walk(n.children ?? []);
    });
  };
  input.trees.forEach(walk);

  const nodeById = new Map(input.nodes.map((n) => [n.id, n]));
  const placements: EmployeePlacement[] = [];
  const primaryNodeOf = new Map<string, string>();

  nodeEmployees.forEach((emps, nodeId) => {
    const n = nodeById.get(nodeId);
    if (!n) return;
    emps.forEach((e) => {
      placements.push({
        id: `active:${nodeId}:${e.id}`,
        employeeId: e.id,
        orgNodeId: nodeId,
        positionId: n.position_id,
        positionTitle: n.position?.name ?? "",
        departmentId: n.department_id,
        departmentName: n.department?.name ?? "",
        areaId: n.branch_id,
        areaName: n.branch?.name ?? "",
        companyId: n.company_id,
        type: e.is_primary ? "utama" : "rangkap",
        startDate: "",
        endDate: null,
      });
      if (e.is_primary) primaryNodeOf.set(e.id, nodeId);
    });
  });

  // atasan = penghuni node induk dari penempatan utama
  const managerOf = (empId: string): string | null => {
    const nodeId = primaryNodeOf.get(empId);
    const parentId = nodeId ? nodeById.get(nodeId)?.parent_id : null;
    if (!parentId) return null;
    return nodeEmployees.get(parentId)?.find((x) => x.id !== empId)?.id ?? null;
  };

  return {
    orgNodes: input.nodes.map(mapOrgNode),
    employees: input.employees.map((e) => mapEmployee(e, managerOf(e.id))),
    placements,
  };
}
