import type { CompanyLevelLimit, SpecialAssessmentPermission } from "@/lib/types";

export interface ApiGrant {
  id: string;
  assessor_employee_id: string | null;
  assessor_node_id: string | null;
  company_id: string;
  branch_id: string | null;
  department_id: string | null;
  position_id: string | null;
  valid_from: string | null;
  valid_to: string | null;
  is_active: boolean;
  note: string | null;
  assessor_employee?: { id: string; name: string; position: string | null; department: string | null } | null;
  assessor_node?: { id: string; name: string | null; branch_id: string | null; position?: { name: string } | null } | null;
}

export interface ApiCompanySetting {
  company_id: string;
  assessor_levels_up: number;
}

/** Backend: penilai = karyawan ATAU node struktur ('posisi' di UI). */
export const mapGrant = (g: ApiGrant): SpecialAssessmentPermission => ({
  id: g.id,
  recipientType: g.assessor_node_id ? "posisi" : "karyawan",
  recipientEmployeeId: g.assessor_employee_id ?? undefined,
  recipientOrgNodeId: g.assessor_node_id ?? undefined,
  companyId: g.company_id,
  areaId: g.branch_id,
  departmentId: g.department_id,
  positionId: g.position_id,
  validFrom: g.valid_from,
  validUntil: g.valid_to,
  note: g.note ?? "",
  active: g.is_active,
});

/** Backend mewajibkan TEPAT SATU dari assessor_employee_id / assessor_node_id. */
export const toGrantBody = (p: Omit<SpecialAssessmentPermission, "id">) => ({
  assessor_employee_id: p.recipientType === "karyawan" ? (p.recipientEmployeeId ?? null) : null,
  assessor_node_id: p.recipientType === "posisi" ? (p.recipientOrgNodeId ?? null) : null,
  company_id: p.companyId,
  branch_id: p.areaId,
  department_id: p.departmentId,
  position_id: p.positionId ?? null,
  valid_from: p.validFrom || null,
  valid_to: p.validUntil || null,
  is_active: p.active,
  note: p.note.trim() || null,
});

export const mapLevelLimit = (s: ApiCompanySetting): CompanyLevelLimit => ({
  companyId: s.company_id,
  maxLevel: Math.min(5, Math.max(1, Math.round(Number(s.assessor_levels_up)))) as CompanyLevelLimit["maxLevel"],
});
