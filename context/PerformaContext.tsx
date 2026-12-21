"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  AppNotification,
  ApproverRule,
  Area,
  Assessment,
  AssessmentIndicatorScore,
  AssessmentPermission,
  Company,
  CompanyLevelLimit,
  Department,
  Employee,
  EmployeePlacement,
  KpiTemplate,
  OrgNode,
  PlacementType,
  Position,
  SpecialAssessmentPermission,
  Unit,
  UserAccount,
} from "@/lib/types";
import {
  SEED_APPROVER_RULES,
  SEED_AREAS,
  SEED_ASSESSMENTS,
  SEED_COMPANIES,
  SEED_DEPARTMENTS,
  SEED_EMPLOYEES,
  SEED_LEVEL_LIMITS,
  SEED_NOTIFICATIONS,
  SEED_ORG_NODES,
  SEED_PERMISSIONS,
  SEED_PLACEMENTS,
  SEED_POSITIONS,
  SEED_SPECIAL_PERMISSIONS,
  SEED_TEMPLATES,
  SEED_UNITS,
  SEED_USERS,
} from "@/lib/seed-data";
import { calculateAssessmentTotal, calculateIndicatorMetrics, formatCurrentIndonesianDate, formatCurrentIndonesianDateTime, subtractOneDayIso, wouldCreateOrgCycle } from "@/lib/kpi-calc";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { toUserAccount } from "@/lib/api/auth";

interface ToastState {
  id: number;
  message: string;
  variant: "success" | "error" | "info";
}

interface PersistedState {
  selectedPeriod: string;
  employees: Employee[];
  companies: Company[];
  areas: Area[];
  departments: Department[];
  positions: Position[];
  units: Unit[];
  templates: KpiTemplate[];
  approverRules: ApproverRule[];
  permissions: AssessmentPermission[];
  specialPermissions: SpecialAssessmentPermission[];
  companyLevelLimits: CompanyLevelLimit[];
  assessments: Assessment[];
  notifications: AppNotification[];
  orgNodes: OrgNode[];
  placements: EmployeePlacement[];
}

const STORAGE_KEY = "performa_kpi_state_v1";

const DEFAULT_STATE: PersistedState = {
  selectedPeriod: "Maret 2026",
  employees: SEED_EMPLOYEES,
  companies: SEED_COMPANIES,
  areas: SEED_AREAS,
  departments: SEED_DEPARTMENTS,
  positions: SEED_POSITIONS,
  units: SEED_UNITS,
  templates: SEED_TEMPLATES,
  approverRules: SEED_APPROVER_RULES,
  permissions: SEED_PERMISSIONS,
  specialPermissions: SEED_SPECIAL_PERMISSIONS,
  companyLevelLimits: SEED_LEVEL_LIMITS,
  assessments: SEED_ASSESSMENTS,
  notifications: SEED_NOTIFICATIONS,
  orgNodes: SEED_ORG_NODES,
  placements: SEED_PLACEMENTS,
};

interface PerformaContextValue {
  hydrated: boolean;
  users: UserAccount[];
  currentUser: UserAccount | null;
  selectedPeriod: string;
  setSelectedPeriod: (period: string) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;

  // Auth
  logout: () => void;
  can: (permission: string) => boolean;

  // Data collections
  employees: Employee[];
  companies: Company[];
  areas: Area[];
  departments: Department[];
  positions: Position[];
  units: Unit[];
  templates: KpiTemplate[];
  approverRules: ApproverRule[];
  permissions: AssessmentPermission[];
  specialPermissions: SpecialAssessmentPermission[];
  companyLevelLimits: CompanyLevelLimit[];
  assessments: Assessment[];
  notifications: AppNotification[];

  // Helpers
  getEmployee: (id: string) => Employee | undefined;
  getPendingApprovalsForUser: (userId: string) => Assessment[];
  getAuthorizedEmployeesForUser: (userId: string) => Employee[];
  getTemplateForEmployee: (employee: Employee) => KpiTemplate;

  // Assessment actions
  createAssessment: (input: { employeeId: string; month: string; year: number; note: string }) => { ok: boolean; assessment?: Assessment; error?: string };
  saveDraftAssessment: (assessmentId: string, indicators: AssessmentIndicatorScore[], evaluatorNote: string) => void;
  submitAssessment: (assessmentId: string, indicators: AssessmentIndicatorScore[], evaluatorNote: string) => void;
  deleteDraftAssessment: (assessmentId: string) => void;
  approveAssessment: (assessmentId: string, note: string) => void;
  rejectAssessment: (assessmentId: string, reason: string) => void;
  reviseRejectedAssessment: (assessmentId: string) => void;

  // Master & config mutations
  setTemplates: React.Dispatch<React.SetStateAction<KpiTemplate[]>>;
  createTemplate: (input: { name: string; companyId: string; areaId: string; departmentId: string; positionId: string }) => KpiTemplate;
  createNewTemplateVersion: (sourceId: string) => KpiTemplate | null;
  activateTemplate: (templateId: string) => void;
  deactivateTemplate: (templateId: string) => void;
  deleteTemplate: (templateId: string) => void;
  setApproverRules: React.Dispatch<React.SetStateAction<ApproverRule[]>>;
  togglePermission: (evaluatorId: string, employeeId: string) => void;
  createSpecialPermission: (input: Omit<SpecialAssessmentPermission, "id">) => void;
  updateSpecialPermission: (id: string, input: Omit<SpecialAssessmentPermission, "id">) => void;
  deleteSpecialPermission: (id: string) => void;
  updateCompanyLevelLimit: (companyId: string, maxLevel: 1 | 2 | 3 | 4 | 5) => void;
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
  setCompanies: React.Dispatch<React.SetStateAction<Company[]>>;
  setAreas: React.Dispatch<React.SetStateAction<Area[]>>;
  setDepartments: React.Dispatch<React.SetStateAction<Department[]>>;
  setPositions: React.Dispatch<React.SetStateAction<Position[]>>;
  setUnits: React.Dispatch<React.SetStateAction<Unit[]>>;
  orgNodes: OrgNode[];
  setOrgNodes: React.Dispatch<React.SetStateAction<OrgNode[]>>;
  placements: EmployeePlacement[];
  setPlacements: React.Dispatch<React.SetStateAction<EmployeePlacement[]>>;
  createEmployeeWithPlacement: (input: { name: string; orgNodeId: string; startDate: string; active: boolean }) => { ok: boolean; employee?: Employee; error?: string };
  updateEmployeeProfile: (employeeId: string, input: { name: string; active: boolean }) => void;
  deleteEmployee: (employeeId: string) => void;
  addEmployeePlacement: (input: { employeeId: string; orgNodeId: string; type: PlacementType; startDate: string; endDate: string | null }) => { ok: boolean; error?: string };
  updatePlacementDates: (placementId: string, startDate: string, endDate: string | null) => void;
  deletePlacement: (placementId: string) => void;
  createOrgNode: (input: { companyId: string; areaId: string; departmentId: string; positionId: string; slotNumber: number; parentNodeId: string | null; label?: string; active: boolean }) => { ok: boolean; node?: OrgNode; error?: string };
  updateOrgNode: (
    nodeId: string,
    input: {
      slotNumber: number;
      parentNodeId: string | null;
      label?: string;
      active: boolean;
    },
  ) => { ok: boolean; error?: string };

  // UI Overlays
  newAssessmentOpen: boolean;
  openNewAssessmentDrawer: () => void;
  closeNewAssessmentDrawer: () => void;
  markAllNotificationsRead: () => void;
  toast: ToastState | null;
  showToast: (message: string, variant?: "success" | "error" | "info") => void;
  dismissToast: () => void;
  resetDemoData: () => void;
}

const PerformaContext = createContext<PerformaContextValue | null>(null);

export function PerformaProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<PersistedState>(DEFAULT_STATE);
  const [globalSearch, setGlobalSearch] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [newAssessmentOpen, setNewAssessmentOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const { user: apiUser, ready: authReady } = useAuth();
  const logoutMut = useLogout();

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          const needsTemplateUpgrade = Array.isArray(parsed.templates) && parsed.templates.some((t) => !t.versionGroupId);
          const needsApproverUpgrade = Array.isArray(parsed.approverRules) && parsed.approverRules.some((r) => !r.areaId);
          const needsOrgUpgrade = !Array.isArray(parsed.orgNodes) || parsed.orgNodes.length === 0 || !Array.isArray(parsed.placements) || parsed.placements.length === 0;
          const needsSpecialPermUpgrade = !Array.isArray(parsed.specialPermissions) || !Array.isArray(parsed.companyLevelLimits) || parsed.companyLevelLimits.length === 0;
          const mergeMeta = <T extends { id: string; createdAt?: string; updatedAt?: string; active?: boolean }>(items: T[] | undefined, seeds: T[]): T[] => {
            if (!items) return seeds;
            const byId = new Map(seeds.map((s) => [s.id, s]));
            return items.map((item) => {
              const seed = byId.get(item.id);
              return {
                ...item,
                active: item.active ?? seed?.active ?? true,
                createdAt: item.createdAt || seed?.createdAt || "10 Jan 2025",
                updatedAt: item.updatedAt || seed?.updatedAt || "12 Mar 2026",
              };
            });
          };

          setState((prev) => ({
            ...prev,
            ...parsed,
            templates: needsTemplateUpgrade ? SEED_TEMPLATES : parsed.templates || prev.templates,
            companies: mergeMeta(needsTemplateUpgrade ? SEED_COMPANIES : parsed.companies || prev.companies, SEED_COMPANIES),
            areas: mergeMeta(parsed.areas || prev.areas, SEED_AREAS),
            departments: mergeMeta(parsed.departments || prev.departments, SEED_DEPARTMENTS),
            positions: mergeMeta(needsOrgUpgrade ? SEED_POSITIONS : parsed.positions || prev.positions, SEED_POSITIONS),
            approverRules: needsApproverUpgrade ? SEED_APPROVER_RULES : parsed.approverRules || prev.approverRules,
            orgNodes: needsOrgUpgrade ? SEED_ORG_NODES : parsed.orgNodes || prev.orgNodes,
            placements: needsOrgUpgrade ? SEED_PLACEMENTS : parsed.placements || prev.placements,
            specialPermissions: needsSpecialPermUpgrade ? SEED_SPECIAL_PERMISSIONS : parsed.specialPermissions || prev.specialPermissions,
            companyLevelLimits: needsSpecialPermUpgrade ? SEED_LEVEL_LIMITS : parsed.companyLevelLimits || prev.companyLevelLimits,
            units: mergeMeta(Array.isArray(parsed.units) && !parsed.units.some((u) => u.id === "unit-jam") ? SEED_UNITS : parsed.units || prev.units, SEED_UNITS),
          }));
        }
      } catch {
        // ignore storage errors
      } finally {
        setHydrated(true);
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state, hydrated]);

  const showToast = useCallback((message: string, variant: "success" | "error" | "info" = "success") => {
    const id = Date.now();
    setToast({ id, message, variant });
    setTimeout(
      () => {
        setToast((curr) => (curr?.id === id ? null : curr));
      },
      variant === "error" ? 4800 : 3200,
    );
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const currentUser = useMemo(() => (apiUser ? toUserAccount(apiUser) : null), [apiUser]);
  const can = useCallback((perm: string) => !!apiUser?.permissions.includes(perm), [apiUser]);
  const logout = useCallback(() => logoutMut.mutate(), [logoutMut.mutate]);

  const setSelectedPeriod = useCallback((selectedPeriod: string) => {
    setState((prev) => ({ ...prev, selectedPeriod }));
  }, []);

  const getEmployee = useCallback((id: string) => state.employees.find((e) => e.id === id), [state.employees]);

  const getPendingApprovalsForUser = useCallback(
    (userId: string) => {
      return state.assessments.filter((a) => {
        if (a.status !== "menunggu" || !a.currentLevel) return false;
        const step = a.approvalFlow.find((s) => s.level === a.currentLevel);
        return step?.approverId === userId && step.status === "menunggu";
      });
    },
    [state.assessments],
  );

  const getAuthorizedEmployeesForUser = useCallback(
    (userId: string) => {
      const user = SEED_USERS.find((u) => u.id === userId);
      const userEmp = user ? state.employees.find((e) => e.email.toLowerCase() === user.email.toLowerCase()) : undefined;
      const allowedIds = new Set(state.permissions.filter((p) => p.evaluatorId === userId && p.active).map((p) => p.employeeId));

      // Include employees covered by special permissions for this user (or their active org nodes)
      const userNodeIds = userEmp ? new Set(state.placements.filter((pl) => pl.employeeId === userEmp.id && !pl.endDate).map((pl) => pl.orgNodeId)) : new Set<string>();

      const matchingRules = state.specialPermissions.filter((sp) => {
        if (!sp.active) return false;
        if (sp.recipientType === "karyawan") {
          return Boolean(userEmp && sp.recipientEmployeeId === userEmp.id);
        }
        return Boolean(sp.recipientOrgNodeId && userNodeIds.has(sp.recipientOrgNodeId));
      });

      if (matchingRules.length > 0) {
        for (const emp of state.employees) {
          if (!emp.active || emp.id === userEmp?.id) continue;
          const matchesSpecial = matchingRules.some((sp) => {
            if (sp.companyId !== emp.companyId) return false;
            if (sp.areaId && sp.areaId !== emp.areaId) return false;
            if (sp.departmentId && sp.departmentId !== emp.departmentId) return false;
            if (sp.positionLevel && !emp.positionName.toLowerCase().includes(sp.positionLevel.toLowerCase())) {
              return false;
            }
            return true;
          });
          if (matchesSpecial) {
            allowedIds.add(emp.id);
          }
        }
      }

      // Include direct/indirect subordinates up to companyLevelLimits
      if (userEmp) {
        const empById = new Map(state.employees.map((e) => [e.id, e]));
        for (const emp of state.employees) {
          if (!emp.active || emp.id === userEmp.id) continue;
          const limit = state.companyLevelLimits.find((c) => c.companyId === emp.companyId)?.maxLevel ?? 1;
          let cursorId = emp.managerId;
          let depth = 1;
          while (cursorId && depth <= limit) {
            if (cursorId === userEmp.id) {
              allowedIds.add(emp.id);
              break;
            }
            cursorId = empById.get(cursorId)?.managerId ?? null;
            depth += 1;
          }
        }
      }

      if (allowedIds.size === 0) {
        return state.employees.filter((e) => e.active && e.id !== "emp-budi");
      }
      return state.employees.filter((e) => e.active && allowedIds.has(e.id));
    },
    [state.permissions, state.specialPermissions, state.companyLevelLimits, state.placements, state.employees],
  );

  const getTemplateForEmployee = useCallback(
    (employee: Employee) => {
      const activeTemplates = state.templates.filter((t) => t.status !== "nonaktif");
      const pool = activeTemplates.length > 0 ? activeTemplates : state.templates;
      return pool.find((t) => t.positionId === employee.positionId) || pool.find((t) => t.departmentName === employee.departmentName) || pool[0];
    },
    [state.templates],
  );

  const createAssessment = useCallback(
    ({ employeeId, month, year, note }: { employeeId: string; month: string; year: number; note: string }) => {
      const periodLabel = `${month} ${year}`;
      const duplicate = state.assessments.find((a) => a.employeeId === employeeId && a.periodLabel === periodLabel);
      if (duplicate) {
        return { ok: false, error: "Penilaian untuk karyawan dan periode ini sudah ada." };
      }

      const emp = state.employees.find((e) => e.id === employeeId);
      if (!emp) {
        return { ok: false, error: "Karyawan tidak ditemukan." };
      }

      const tpl = getTemplateForEmployee(emp);
      const rule = state.approverRules.find((r) => r.areaId === emp.areaId) || state.approverRules.find((r) => r.departmentId === emp.departmentId) || state.approverRules[0];

      const activeLevels = rule.levels.filter((lvl): lvl is typeof lvl & { approverId: string } => Boolean(lvl.approverId)).sort((a, b) => a.level - b.level);

      const indicators: AssessmentIndicatorScore[] = tpl.items.map((item) => ({
        indicatorId: item.id,
        name: item.name,
        description: item.description,
        unitName: item.unitName,
        unitType: item.unitType,
        target: item.target,
        weight: item.weight,
        realization: null,
        achievementPct: null,
        score: null,
        weightedValue: null,
      }));

      const newAssessment: Assessment = {
        id: `asmt-${Date.now()}`,
        employeeId: emp.id,
        evaluatorId: currentUser?.id || "user-andi",
        evaluatorName: currentUser?.name || "Andi Supervisor",
        periodMonth: month,
        periodYear: year,
        periodLabel,
        status: "draft",
        currentLevel: null,
        totalScore: 0,
        evaluatorNote: note,
        updatedAt: formatCurrentIndonesianDate(),
        indicators,
        approvalFlow: activeLevels.map((lvl) => ({
          level: lvl.level,
          approverId: lvl.approverId,
          approverName: lvl.approverName,
          status: "belum_giliran",
        })),
        revisionHistory: [],
      };

      setState((prev) => ({
        ...prev,
        assessments: [newAssessment, ...prev.assessments],
      }));
      showToast(`Draft penilaian ${emp.name} (${periodLabel}) berhasil dibuat.`);
      return { ok: true, assessment: newAssessment };
    },
    [state.assessments, state.employees, state.approverRules, currentUser, getTemplateForEmployee, showToast],
  );

  const saveDraftAssessment = useCallback(
    (assessmentId: string, rawIndicators: AssessmentIndicatorScore[], evaluatorNote: string) => {
      const recalculated = rawIndicators.map((ind) => calculateIndicatorMetrics(ind, ind.realization));
      const totalScore = calculateAssessmentTotal(recalculated);
      setState((prev) => ({
        ...prev,
        assessments: prev.assessments.map((a) =>
          a.id === assessmentId
            ? {
                ...a,
                indicators: recalculated,
                totalScore,
                evaluatorNote,
                updatedAt: formatCurrentIndonesianDate(),
              }
            : a,
        ),
      }));
      showToast("Draft penilaian berhasil disimpan.");
    },
    [showToast],
  );

  const submitAssessment = useCallback(
    (assessmentId: string, rawIndicators: AssessmentIndicatorScore[], evaluatorNote: string) => {
      const recalculated = rawIndicators.map((ind) => calculateIndicatorMetrics({ ...ind, flagged: false }, ind.realization));
      const totalScore = calculateAssessmentTotal(recalculated);
      const timestamp = formatCurrentIndonesianDateTime();

      setState((prev) => ({
        ...prev,
        assessments: prev.assessments.map((a) => {
          if (a.id !== assessmentId) return a;
          const emp = prev.employees.find((e) => e.id === a.employeeId);
          const sortedFlow = [...a.approvalFlow].sort((x, y) => x.level - y.level);
          const firstLevel = sortedFlow[0]?.level ?? null;
          return {
            ...a,
            status: firstLevel ? "menunggu" : "disetujui",
            currentLevel: firstLevel,
            totalScore,
            evaluatorNote,
            updatedAt: formatCurrentIndonesianDate(),
            submittedRelative: "Baru saja",
            rejectedBy: undefined,
            rejectionNote: undefined,
            indicators: recalculated,
            approvalFlow: sortedFlow.map((step) => ({
              ...step,
              status: firstLevel && step.level === firstLevel ? "menunggu" : "belum_giliran",
              timestamp: undefined,
              note: undefined,
            })),
            revisionHistory: [
              {
                id: `rev-${Date.now()}`,
                title: `Diajukan oleh ${currentUser?.name || a.evaluatorName}`,
                detail: `Pengajuan penilaian ${emp?.name || ""} periode ${a.periodLabel}`,
                timestamp,
                type: "submitted",
              },
              ...a.revisionHistory,
            ],
          };
        }),
        notifications: [
          {
            id: `notif-${Date.now()}`,
            title: "Penilaian baru diajukan",
            description: `${currentUser?.name || "Penilai"} mengajukan penilaian KPI untuk persetujuan Level 1.`,
            time: "Baru saja",
            read: false,
            assessmentId,
          },
          ...prev.notifications,
        ],
      }));
      showToast("Penilaian berhasil diajukan ke jalur persetujuan.");
    },
    [currentUser, showToast],
  );

  const deleteDraftAssessment = useCallback(
    (assessmentId: string) => {
      setState((prev) => ({
        ...prev,
        assessments: prev.assessments.filter((a) => a.id !== assessmentId),
      }));
      showToast("Draft penilaian telah dihapus.");
    },
    [showToast],
  );

  const approveAssessment = useCallback(
    (assessmentId: string, note: string) => {
      const timestamp = formatCurrentIndonesianDateTime();
      const todayFull = formatCurrentIndonesianDate();
      setState((prev) => {
        const target = prev.assessments.find((a) => a.id === assessmentId);
        if (!target || !target.currentLevel) return prev;
        const level = target.currentLevel;
        const sortedSteps = [...target.approvalFlow].sort((x, y) => x.level - y.level);
        const nextStep = sortedSteps.find((s) => s.level > level);
        const isFinal = !nextStep;
        const nextLevel = nextStep ? nextStep.level : null;

        return {
          ...prev,
          assessments: prev.assessments.map((a) => {
            if (a.id !== assessmentId) return a;
            return {
              ...a,
              status: isFinal ? "disetujui" : "menunggu",
              currentLevel: nextLevel,
              updatedAt: todayFull,
              approvedAt: isFinal ? "5 Desember 2026" : undefined,
              approvalFlow: a.approvalFlow.map((step) => {
                if (step.level === level) {
                  return {
                    ...step,
                    status: "disetujui",
                    timestamp,
                    note: note.trim() || undefined,
                  };
                }
                if (nextLevel && step.level === nextLevel) {
                  return { ...step, status: "menunggu" };
                }
                return step;
              }),
              revisionHistory: [
                {
                  id: `rev-${Date.now()}`,
                  title: `Disetujui oleh ${currentUser?.name || "Approver"} (Level ${level})`,
                  detail: note.trim() ? `Catatan: "${note.trim()}"` : "Disetujui tanpa catatan",
                  timestamp,
                  type: "approved",
                },
                ...a.revisionHistory,
              ],
            };
          }),
        };
      });
      showToast("Penilaian berhasil disetujui.");
    },
    [currentUser, showToast],
  );

  const rejectAssessment = useCallback(
    (assessmentId: string, reason: string) => {
      const timestamp = formatCurrentIndonesianDateTime();
      setState((prev) => {
        const target = prev.assessments.find((a) => a.id === assessmentId);
        if (!target || !target.currentLevel) return prev;
        const level = target.currentLevel;
        const approverName = currentUser?.name || "Approver";
        return {
          ...prev,
          assessments: prev.assessments.map((a) => {
            if (a.id !== assessmentId) return a;
            return {
              ...a,
              status: "ditolak",
              updatedAt: formatCurrentIndonesianDate(),
              rejectedBy: `${approverName} (Level ${level})`,
              rejectionNote: reason.trim(),
              indicators: a.indicators.map((ind, idx) => (idx === 0 ? { ...ind, flagged: true } : ind)),
              approvalFlow: a.approvalFlow.map((step) => (step.level === level ? { ...step, status: "ditolak", timestamp, note: reason.trim() } : step)),
              revisionHistory: [
                {
                  id: `rev-${Date.now()}`,
                  title: `Ditolak oleh ${approverName} (Level ${level})`,
                  detail: `Alasan: "${reason.trim()}"`,
                  timestamp,
                  type: "rejected",
                },
                ...a.revisionHistory,
              ],
            };
          }),
        };
      });
      showToast("Penilaian dikembalikan untuk revisi.", "info");
    },
    [currentUser, showToast],
  );

  const reviseRejectedAssessment = useCallback(
    (assessmentId: string) => {
      const timestamp = formatCurrentIndonesianDateTime();
      setState((prev) => ({
        ...prev,
        assessments: prev.assessments.map((a) =>
          a.id === assessmentId
            ? {
                ...a,
                status: "draft",
                currentLevel: null,
                updatedAt: formatCurrentIndonesianDate(),
                revisionHistory: [
                  {
                    id: `rev-${Date.now()}`,
                    title: `Revisi dimulai oleh ${currentUser?.name || "Penilai"}`,
                    detail: "Status diubah ke draft untuk pembaruan realisasi KPI",
                    timestamp,
                    type: "revised",
                  },
                  ...a.revisionHistory,
                ],
              }
            : a,
        ),
      }));
      showToast("Mode revisi aktif. Perbarui nilai KPI lalu ajukan ulang.", "info");
    },
    [currentUser, showToast],
  );

  const togglePermission = useCallback(
    (evaluatorId: string, employeeId: string) => {
      setState((prev) => {
        const existing = prev.permissions.find((p) => p.evaluatorId === evaluatorId && p.employeeId === employeeId);
        if (existing) {
          return {
            ...prev,
            permissions: prev.permissions.map((p) => (p.id === existing.id ? { ...p, active: !p.active } : p)),
          };
        }
        return {
          ...prev,
          permissions: [...prev.permissions, { id: `perm-${Date.now()}`, evaluatorId, employeeId, active: true }],
        };
      });
      showToast("Izin menilai berhasil diperbarui.");
    },
    [showToast],
  );

  const createSpecialPermission = useCallback(
    (input: Omit<SpecialAssessmentPermission, "id">) => {
      const newPerm: SpecialAssessmentPermission = {
        ...input,
        id: `sperm-${Date.now()}`,
      };
      setState((prev) => ({
        ...prev,
        specialPermissions: [newPerm, ...prev.specialPermissions],
      }));
      showToast("Izin menilai khusus berhasil ditambahkan.");
    },
    [showToast],
  );

  const updateSpecialPermission = useCallback(
    (id: string, input: Omit<SpecialAssessmentPermission, "id">) => {
      setState((prev) => ({
        ...prev,
        specialPermissions: prev.specialPermissions.map((sp) => (sp.id === id ? { ...input, id } : sp)),
      }));
      showToast("Izin menilai khusus berhasil diperbarui.");
    },
    [showToast],
  );

  const deleteSpecialPermission = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        specialPermissions: prev.specialPermissions.filter((sp) => sp.id !== id),
      }));
      showToast("Izin menilai khusus telah dihapus.", "info");
    },
    [showToast],
  );

  const updateCompanyLevelLimit = useCallback(
    (companyId: string, maxLevel: 1 | 2 | 3 | 4 | 5) => {
      setState((prev) => {
        const exists = prev.companyLevelLimits.some((c) => c.companyId === companyId);
        const updated = exists ? prev.companyLevelLimits.map((c) => (c.companyId === companyId ? { ...c, maxLevel } : c)) : [...prev.companyLevelLimits, { companyId, maxLevel }];
        return { ...prev, companyLevelLimits: updated };
      });
      const companyName = state.companies.find((c) => c.id === companyId)?.name || "Perusahaan";
      showToast(`Batas level atasan ${companyName} diperbarui menjadi ${maxLevel} level.`);
    },
    [state.companies, showToast],
  );

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    setState(DEFAULT_STATE);
    localStorage.removeItem(STORAGE_KEY);
    showToast("Data demo dikembalikan ke kondisi awal.", "info");
  }, [showToast]);

  const setTemplates: React.Dispatch<React.SetStateAction<KpiTemplate[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      templates: typeof updater === "function" ? updater(prev.templates) : updater,
    }));
  }, []);

  const createTemplate = useCallback(
    (input: { name: string; companyId: string; areaId: string; departmentId: string; positionId: string }) => {
      const company = state.companies.find((c) => c.id === input.companyId);
      const area = state.areas.find((a) => a.id === input.areaId);
      const dept = state.departments.find((d) => d.id === input.departmentId);
      const pos = state.positions.find((p) => p.id === input.positionId);

      const newTpl: KpiTemplate = {
        id: `tpl-${Date.now()}`,
        name: input.name.trim(),
        companyId: company?.id || input.companyId,
        companyName: company?.name || "PT Maju Bersama",
        areaId: area?.id || input.areaId,
        areaName: area?.name || "Kantor Pusat",
        departmentId: dept?.id || input.departmentId,
        departmentName: dept?.name || "Umum",
        positionId: pos?.id || input.positionId,
        positionName: pos?.level || pos?.name || "Staf",
        status: "nonaktif",
        locked: false,
        version: 1,
        versionGroupId: `vg-${Date.now()}`,
        items: [],
      };

      setState((prev) => ({
        ...prev,
        templates: [newTpl, ...prev.templates],
      }));
      showToast(`Indikator "${newTpl.name}" berhasil dibuat.`);
      return newTpl;
    },
    [state.companies, state.areas, state.departments, state.positions, showToast],
  );

  const createNewTemplateVersion = useCallback(
    (sourceId: string): KpiTemplate | null => {
      const source = state.templates.find((t) => t.id === sourceId);
      if (!source) return null;

      const groupKey = source.versionGroupId || source.id;
      const groupVersions = state.templates.filter((t) => (t.versionGroupId || t.id) === groupKey);
      const maxVer = groupVersions.reduce((m, t) => Math.max(m, t.version || 1), 1);
      const nextVer = maxVer + 1;

      const cloned: KpiTemplate = {
        ...source,
        id: `tpl-${Date.now()}`,
        status: "nonaktif",
        locked: false,
        version: nextVer,
        replacesVersion: source.version || 1,
        versionGroupId: groupKey,
        items: source.items.map((item, idx) => ({
          ...item,
          id: `${item.id}-v${nextVer}-${idx}`,
          scoreRules: (item.scoreRules || []).map((sr, rIdx) => ({
            ...sr,
            id: `${sr.id}-v${nextVer}-${rIdx}`,
          })),
        })),
      };

      setState((prev) => ({
        ...prev,
        templates: [cloned, ...prev.templates],
      }));
      showToast(`Versi baru v${nextVer} untuk "${cloned.name}" berhasil dibuat.`);
      return cloned;
    },
    [state.templates, showToast],
  );

  const activateTemplate = useCallback(
    (templateId: string) => {
      setState((prev) => {
        const target = prev.templates.find((t) => t.id === templateId);
        if (!target) return prev;
        const groupKey = target.versionGroupId || target.id;
        return {
          ...prev,
          templates: prev.templates.map((t) => {
            if (t.id === templateId) return { ...t, status: "aktif" };
            if ((t.versionGroupId || t.id) === groupKey) return { ...t, status: "nonaktif" };
            return t;
          }),
        };
      });
      showToast("Indikator KPI berhasil diaktifkan.");
    },
    [showToast],
  );

  const deactivateTemplate = useCallback(
    (templateId: string) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((t) => (t.id === templateId ? { ...t, status: "nonaktif" } : t)),
      }));
      showToast("Indikator KPI dinonaktifkan.", "info");
    },
    [showToast],
  );

  const deleteTemplate = useCallback(
    (templateId: string) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.filter((t) => t.id !== templateId || t.locked),
      }));
      showToast("Indikator KPI telah dihapus.");
    },
    [showToast],
  );

  const setApproverRules: React.Dispatch<React.SetStateAction<ApproverRule[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      approverRules: typeof updater === "function" ? updater(prev.approverRules) : updater,
    }));
  }, []);

  const setEmployees: React.Dispatch<React.SetStateAction<Employee[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      employees: typeof updater === "function" ? updater(prev.employees) : updater,
    }));
  }, []);

  const setCompanies: React.Dispatch<React.SetStateAction<Company[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      companies: typeof updater === "function" ? updater(prev.companies) : updater,
    }));
  }, []);

  const setAreas: React.Dispatch<React.SetStateAction<Area[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      areas: typeof updater === "function" ? updater(prev.areas) : updater,
    }));
  }, []);

  const setDepartments: React.Dispatch<React.SetStateAction<Department[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      departments: typeof updater === "function" ? updater(prev.departments) : updater,
    }));
  }, []);

  const setPositions: React.Dispatch<React.SetStateAction<Position[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      positions: typeof updater === "function" ? updater(prev.positions) : updater,
    }));
  }, []);

  const setUnits: React.Dispatch<React.SetStateAction<Unit[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      units: typeof updater === "function" ? updater(prev.units) : updater,
    }));
  }, []);

  const setOrgNodes: React.Dispatch<React.SetStateAction<OrgNode[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      orgNodes: typeof updater === "function" ? updater(prev.orgNodes) : updater,
    }));
  }, []);

  const setPlacements: React.Dispatch<React.SetStateAction<EmployeePlacement[]>> = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      placements: typeof updater === "function" ? updater(prev.placements) : updater,
    }));
  }, []);

  const createEmployeeWithPlacement = useCallback(
    ({ name, orgNodeId, startDate, active }: { name: string; orgNodeId: string; startDate: string; active: boolean }) => {
      const trimmed = name.trim();
      if (!trimmed) {
        return { ok: false, error: "Nama lengkap wajib diisi." };
      }
      const node = state.orgNodes.find((n) => n.id === orgNodeId);
      if (!node) {
        return { ok: false, error: "Posisi pada struktur wajib dipilih." };
      }
      const pos = state.positions.find((p) => p.id === node.positionId);
      const dept = state.departments.find((d) => d.id === node.departmentId);
      const area = state.areas.find((a) => a.id === node.areaId);

      const initials =
        trimmed
          .split(/\s+/)
          .slice(0, 2)
          .map((s) => s[0]?.toUpperCase() || "")
          .join("") || "KR";

      const tones: Employee["avatarTone"][] = ["primary", "info", "success", "warning"];
      const avatarTone = tones[state.employees.length % tones.length];

      // Derive managerId from parent org node's active placement if any
      const parentPlacement = node.parentNodeId ? state.placements.find((pl) => pl.orgNodeId === node.parentNodeId && !pl.endDate) : undefined;

      const empId = `emp-${Date.now()}`;
      const newEmp: Employee = {
        id: empId,
        nik: `EMP-2026-${String(state.employees.length + 1).padStart(3, "0")}`,
        name: trimmed,
        initials,
        email: `${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@performa.co.id`,
        positionId: node.positionId,
        positionName: pos?.level || node.title,
        departmentId: node.departmentId,
        departmentName: dept?.name || "Umum",
        areaId: node.areaId,
        areaName: area?.name || "Pusat",
        companyId: node.companyId,
        managerId: parentPlacement?.employeeId ?? null,
        avatarTone,
        active,
      };

      const newPlacement: EmployeePlacement = {
        id: `plc-${Date.now()}`,
        employeeId: empId,
        orgNodeId: node.id,
        positionId: node.positionId,
        positionTitle: node.title,
        departmentId: node.departmentId,
        departmentName: dept?.name || "Umum",
        areaId: node.areaId,
        areaName: area?.name || "Pusat",
        companyId: node.companyId,
        type: "utama",
        startDate,
        endDate: null,
      };

      setState((prev) => ({
        ...prev,
        employees: [newEmp, ...prev.employees],
        placements: [newPlacement, ...prev.placements],
      }));
      showToast(`Karyawan ${newEmp.name} berhasil ditambahkan.`);
      return { ok: true, employee: newEmp };
    },
    [state.orgNodes, state.positions, state.departments, state.areas, state.employees.length, state.placements, showToast],
  );

  const updateEmployeeProfile = useCallback(
    (employeeId: string, input: { name: string; active: boolean }) => {
      const trimmed = input.name.trim();
      if (!trimmed) return;
      const initials =
        trimmed
          .split(/\s+/)
          .slice(0, 2)
          .map((s) => s[0]?.toUpperCase() || "")
          .join("") || "KR";

      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? { ...e, name: trimmed, initials, active: input.active } : e)),
      }));
      showToast(`Data karyawan ${trimmed} berhasil diperbarui.`);
    },
    [showToast],
  );

  const deleteEmployee = useCallback(
    (employeeId: string) => {
      const target = state.employees.find((e) => e.id === employeeId);
      setState((prev) => ({
        ...prev,
        employees: prev.employees.filter((e) => e.id !== employeeId),
        placements: prev.placements.filter((p) => p.employeeId !== employeeId),
        permissions: prev.permissions.filter((p) => p.employeeId !== employeeId),
      }));
      showToast(`Data ${target?.name || "karyawan"} telah dihapus.`, "info");
    },
    [state.employees, showToast],
  );

  const addEmployeePlacement = useCallback(
    ({ employeeId, orgNodeId, type, startDate, endDate }: { employeeId: string; orgNodeId: string; type: PlacementType; startDate: string; endDate: string | null }) => {
      const hasActiveOnSameNode = state.placements.some((p) => p.employeeId === employeeId && p.orgNodeId === orgNodeId && !p.endDate);
      if (hasActiveOnSameNode) {
        return { ok: false, error: "Karyawan sudah ditempatkan pada node ini." };
      }

      const node = state.orgNodes.find((n) => n.id === orgNodeId);
      if (!node) {
        return { ok: false, error: "Posisi tujuan tidak ditemukan." };
      }

      const pos = state.positions.find((p) => p.id === node.positionId);
      const dept = state.departments.find((d) => d.id === node.departmentId);
      const area = state.areas.find((a) => a.id === node.areaId);
      const parentPlacement = node.parentNodeId ? state.placements.find((pl) => pl.orgNodeId === node.parentNodeId && !pl.endDate) : undefined;

      const newPlacement: EmployeePlacement = {
        id: `plc-${Date.now()}`,
        employeeId,
        orgNodeId: node.id,
        positionId: node.positionId,
        positionTitle: node.title,
        departmentId: node.departmentId,
        departmentName: dept?.name || "Umum",
        areaId: node.areaId,
        areaName: area?.name || "Pusat",
        companyId: node.companyId,
        type,
        startDate,
        endDate: endDate || null,
      };

      const closingDate = subtractOneDayIso(startDate);

      setState((prev) => {
        const updatedPlacements = prev.placements.map((p) => {
          if (type === "utama" && p.employeeId === employeeId && p.type === "utama" && !p.endDate) {
            return { ...p, endDate: closingDate };
          }
          return p;
        });

        const updatedEmployees =
          type === "utama"
            ? prev.employees.map((e) =>
                e.id === employeeId
                  ? {
                      ...e,
                      positionId: node.positionId,
                      positionName: pos?.level || node.title,
                      departmentId: node.departmentId,
                      departmentName: dept?.name || e.departmentName,
                      areaId: node.areaId,
                      areaName: area?.name || e.areaName,
                      companyId: node.companyId,
                      managerId: parentPlacement?.employeeId ?? e.managerId,
                    }
                  : e,
              )
            : prev.employees;

        return {
          ...prev,
          placements: [newPlacement, ...updatedPlacements],
          employees: updatedEmployees,
        };
      });

      showToast("Penempatan baru berhasil ditambahkan.");
      return { ok: true };
    },
    [state.placements, state.orgNodes, state.positions, state.departments, state.areas, showToast],
  );

  const updatePlacementDates = useCallback(
    (placementId: string, startDate: string, endDate: string | null) => {
      setState((prev) => ({
        ...prev,
        placements: prev.placements.map((p) => (p.id === placementId ? { ...p, startDate, endDate: endDate || null } : p)),
      }));
      showToast("Tanggal penempatan berhasil diperbarui.");
    },
    [showToast],
  );

  const deletePlacement = useCallback(
    (placementId: string) => {
      setState((prev) => ({
        ...prev,
        placements: prev.placements.filter((p) => p.id !== placementId),
      }));
      showToast("Riwayat penempatan dihapus.", "info");
    },
    [showToast],
  );

  const createOrgNode = useCallback(
    (input: { companyId: string; areaId: string; departmentId: string; positionId: string; slotNumber: number; parentNodeId: string | null; label?: string; active: boolean }) => {
      const pos = state.positions.find((p) => p.id === input.positionId);
      const nodeId = `node-${Date.now()}`;
      const newNode: OrgNode = {
        id: nodeId,
        companyId: input.companyId,
        areaId: input.areaId,
        departmentId: input.departmentId,
        positionId: input.positionId,
        title: pos?.name || "Posisi Baru",
        slotNumber: Math.max(1, input.slotNumber || 1),
        parentNodeId: input.parentNodeId || null,
        label: input.label?.trim() || undefined,
        active: input.active,
      };
      setState((prev) => ({
        ...prev,
        orgNodes: [...prev.orgNodes, newNode],
      }));
      showToast(`Node "${newNode.title}" berhasil ditambahkan.`);
      return { ok: true, node: newNode };
    },
    [state.positions, showToast],
  );

  const updateOrgNode = useCallback(
    (
      nodeId: string,
      input: {
        slotNumber: number;
        parentNodeId: string | null;
        label?: string;
        active: boolean;
      },
    ) => {
      if (wouldCreateOrgCycle(state.orgNodes, nodeId, input.parentNodeId)) {
        return { ok: false, error: "Hierarki atasan membentuk siklus." };
      }
      setState((prev) => ({
        ...prev,
        orgNodes: prev.orgNodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                slotNumber: Math.max(1, input.slotNumber || 1),
                parentNodeId: input.parentNodeId || null,
                label: input.label?.trim() || undefined,
                active: input.active,
              }
            : n,
        ),
      }));
      showToast("Node struktur berhasil diperbarui.");
      return { ok: true };
    },
    [state.orgNodes, showToast],
  );

  return (
    <PerformaContext.Provider
      value={{
        hydrated: hydrated && authReady,
        users: SEED_USERS,
        currentUser,
        selectedPeriod: state.selectedPeriod,
        setSelectedPeriod,
        globalSearch,
        setGlobalSearch,
        sidebarCollapsed,
        setSidebarCollapsed,
        logout,
        can,
        employees: state.employees,
        companies: state.companies,
        areas: state.areas,
        departments: state.departments,
        positions: state.positions,
        units: state.units,
        templates: state.templates,
        approverRules: state.approverRules,
        permissions: state.permissions,
        specialPermissions: state.specialPermissions,
        companyLevelLimits: state.companyLevelLimits,
        assessments: state.assessments,
        notifications: state.notifications,
        orgNodes: state.orgNodes,
        placements: state.placements,
        getEmployee,
        getPendingApprovalsForUser,
        getAuthorizedEmployeesForUser,
        getTemplateForEmployee,
        createAssessment,
        saveDraftAssessment,
        submitAssessment,
        deleteDraftAssessment,
        approveAssessment,
        rejectAssessment,
        reviseRejectedAssessment,
        setTemplates,
        createTemplate,
        createNewTemplateVersion,
        activateTemplate,
        deactivateTemplate,
        deleteTemplate,
        setApproverRules,
        togglePermission,
        createSpecialPermission,
        updateSpecialPermission,
        deleteSpecialPermission,
        updateCompanyLevelLimit,
        setEmployees,
        setCompanies,
        setAreas,
        setDepartments,
        setPositions,
        setUnits,
        setOrgNodes,
        setPlacements,
        createEmployeeWithPlacement,
        updateEmployeeProfile,
        deleteEmployee,
        addEmployeePlacement,
        updatePlacementDates,
        deletePlacement,
        createOrgNode,
        updateOrgNode,
        newAssessmentOpen,
        openNewAssessmentDrawer: () => setNewAssessmentOpen(true),
        closeNewAssessmentDrawer: () => setNewAssessmentOpen(false),
        markAllNotificationsRead,
        toast,
        showToast,
        dismissToast,
        resetDemoData,
      }}
    >
      {children}
    </PerformaContext.Provider>
  );
}

export function usePerforma() {
  const ctx = useContext(PerformaContext);
  if (!ctx) throw new Error("usePerforma must be used within PerformaProvider");
  return ctx;
}
