import type { Area, ApproverLevelConfig, ApproverRule, UserAccount } from "@/lib/types";
import { initialsOf } from "@/lib/api/auth";

export interface ApiApproval {
  id: string;
  company_id: string;
  branch_id: string;
  level: number;
  user_id: string;
  user?: { id: string; name: string; email: string };
}

const TONE_OF_LEVEL = { 1: "primary", 2: "info", 3: "success" } as const;

/**
 * Satu baris per area untuk satu perusahaan. Area di backend bersifat global,
 * jadi semua area ditampilkan; area tanpa pengaturan tampil dengan level kosong.
 */
export function buildApproverRules(input: { companyId: string; companyName: string; areas: Area[]; approvals: ApiApproval[]; users: UserAccount[] }): ApproverRule[] {
  const userById = new Map(input.users.map((u) => [u.id, u]));

  return input.areas.map((area) => {
    const levels: ApproverLevelConfig[] = ([1, 2, 3] as const).map((level) => {
      const row = input.approvals.find((a) => a.branch_id === area.id && a.level === level);
      if (!row) return { level, approverId: null, approverName: "", roleTitle: "" };

      const user = userById.get(row.user_id);
      const name = user?.name ?? row.user?.name ?? "";
      return {
        level,
        approverId: row.user_id,
        approverName: name,
        approverInitials: user?.initials ?? initialsOf(name),
        avatarTone: TONE_OF_LEVEL[level],
        roleTitle: user?.roleLabel ?? "",
      };
    });

    return {
      id: `rule-${area.id}`,
      companyId: input.companyId,
      companyName: input.companyName,
      areaId: area.id,
      areaName: area.name,
      updatedAt: "—", // backend tidak menyimpan waktu pembaruan per pengaturan
      levels,
    };
  });
}

/** Body PUT: hanya level yang terisi. Level kosong tidak dikirim (backend menghapus lalu membuat ulang). */
export function toApprovalsBody(levels: ApproverLevelConfig[]) {
  return levels.filter((l): l is ApproverLevelConfig & { approverId: string } => Boolean(l.approverId)).map((l) => ({ level: l.level, user_id: l.approverId }));
}
