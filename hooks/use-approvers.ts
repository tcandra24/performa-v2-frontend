"use client";

import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiError } from "@/lib/api";
import { buildApproverRules, toApprovalsBody, type ApiApproval } from "@/lib/api/approvers";
import { toUserAccount, type ApiUser } from "@/lib/api/auth";
import { fetchAll } from "@/lib/api/master";
import { usePerforma } from "@/context/PerformaContext";
import { areaHooks } from "@/hooks/use-master";
import type { ActionResult } from "@/hooks/use-org";
import { errorMessage } from "@/lib/errors";
import { qk } from "@/lib/query-keys";
import type { Area, ApproverLevelConfig, Company, UserAccount } from "@/lib/types";

const NO_AREAS: Area[] = [];
const NO_USERS: UserAccount[] = [];
const NO_APPROVALS: ApiApproval[] = [];

/** Calon approver: akun pengguna (bukan karyawan). Butuh permission user.view. */
export function useApprovalUsers() {
  return useQuery<UserAccount[], ApiError>({
    queryKey: qk.setting("users"),
    queryFn: async () => (await fetchAll<ApiUser>("/setting/users")).map(toUserAccount),
    staleTime: 60_000,
    retry: false,
  });
}

/** Aturan approver per area untuk satu perusahaan. */
export function useApproverRules(companyId: string, companies: Company[]) {
  const areasQ = areaHooks.useList();
  const usersQ = useApprovalUsers();
  const approvalsQ = useQuery<ApiApproval[], ApiError>({
    queryKey: qk.kpi("approvals", { companyId }),
    queryFn: async () => (await api<{ data: ApiApproval[] }>("/kpi/approval-settings", { query: { company_id: companyId } })).data,
    enabled: !!companyId,
    staleTime: 15_000,
  });

  const rules = useMemo(
    () =>
      buildApproverRules({
        companyId,
        companyName: companies.find((c) => c.id === companyId)?.name ?? "",
        areas: areasQ.data ?? NO_AREAS,
        approvals: approvalsQ.data ?? NO_APPROVALS,
        users: usersQ.data ?? NO_USERS,
      }),
    [companyId, companies, areasQ.data, approvalsQ.data, usersQ.data],
  );

  const mainError = areasQ.error ?? approvalsQ.error;
  return {
    rules,
    users: usersQ.data ?? NO_USERS,
    // pengguna tidak memblokir tampilan: nama approver tetap datang dari pengaturan itu sendiri
    isPending: areasQ.isPending || (!!companyId && approvalsQ.isPending),
    error: mainError ? errorMessage(mainError) : null,
    usersError: usersQ.error ? errorMessage(usersQ.error) : null,
  };
}

export function useApproverActions() {
  const qc = useQueryClient();
  const { showToast } = usePerforma();

  /** Menggantikan SEMUA level approver pada satu (perusahaan, area). */
  const saveApprovers = async (input: { companyId: string; areaId: string; areaName: string; levels: ApproverLevelConfig[] }): Promise<ActionResult> => {
    try {
      await api("/kpi/approval-settings", {
        method: "PUT",
        body: {
          company_id: input.companyId,
          branch_id: input.areaId,
          levels: toApprovalsBody(input.levels),
        },
      });
      await qc.invalidateQueries({ queryKey: ["kpi"] });
      showToast(`Pengaturan approver area ${input.areaName} berhasil disimpan.`);
      return { ok: true };
    } catch (e) {
      const error = errorMessage(e, "Gagal menyimpan pengaturan approver.");
      showToast(error, "error");
      return { ok: false, error };
    }
  };

  return { saveApprovers };
}
