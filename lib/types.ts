export type RoleType = "penilai" | "approver" | "admin";

export interface UserAccount {
  id: string;
  name: string;
  initials: string;
  email: string;
  password: string;
  roleLabel: string;
  roleType: RoleType;
  roles: string[];
  approverLevel?: 1 | 2 | 3;
  /** masih memakai kata sandi sementara */
  mustChangePassword?: boolean;
  avatarTone: "primary" | "info" | "success" | "warning";
}

export interface Company {
  id: string;
  code?: string;
  name: string;
  industry?: string;
  city?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Area {
  id: string;
  code?: string;
  name: string;
  companyId?: string;
  city?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Department {
  id: string;
  code?: string;
  name: string;
  headName?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Position {
  id: string;
  code?: string;
  name: string;
  level: string;
  departmentId?: string;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Unit {
  id: string;
  name: string;
  symbol: string;
  type: "percent" | "unit_inverse" | "unit_direct" | "yes_no";
  description?: string;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Employee {
  id: string;
  nik: string;
  name: string;
  initials: string;
  email: string;
  employmentType: EmploymentType;
  positionId: string;
  positionName: string;
  departmentId: string;
  departmentName: string;
  areaId: string;
  areaName: string;
  companyId: string;
  managerId: string | null;
  avatarTone: "primary" | "info" | "success" | "warning" | "danger" | "muted";
  active: boolean;
}

export interface OrgNode {
  id: string;
  companyId: string;
  areaId: string;
  departmentId: string;
  positionId: string;
  title: string;
  slotNumber: number;
  parentNodeId: string | null;
  label?: string;
  active: boolean;
}

export type PlacementType = "utama" | "rangkap";

export interface EmployeePlacement {
  id: string;
  employeeId: string;
  orgNodeId: string;
  positionId: string;
  positionTitle: string;
  departmentId: string;
  departmentName: string;
  areaId: string;
  areaName: string;
  companyId: string;
  type: PlacementType;
  startDate: string;
  endDate: string | null;
}

export type ScoreOperator = "=" | ">=" | "<=" | ">" | "<" | "antara";

export type ScoreColorToken = "score-1" | "score-2" | "score-3" | "score-4" | "score-5";

export interface ScoreRule {
  id: string;
  level: 1 | 2 | 3 | 4 | 5;
  operator: ScoreOperator;
  value1: string;
  value2?: string;
  color: ScoreColorToken;
}

export type IndicatorKind = "Persen" | "Umum" | "Ya/Tidak";
export type IndicatorDirection = "Makin tinggi makin baik" | "Makin rendah makin baik";
export type IndicatorScoreSource = "Pencapaian" | "Nilai langsung";

export interface KpiIndicatorItem {
  id: string;
  name: string;
  description: string;
  unitName: string;
  unitType: "percent" | "unit_inverse" | "unit_direct" | "yes_no";
  target: number | "Ya";
  weight: number;
  kind?: IndicatorKind;
  direction?: IndicatorDirection;
  scoreSource?: IndicatorScoreSource;
  formulaNote?: string;
  scoreRules?: ScoreRule[];
}

export interface KpiTemplate {
  id: string;
  name: string;
  companyId?: string;
  companyName?: string;
  areaId?: string;
  areaName?: string;
  departmentId?: string;
  departmentName: string;
  positionId: string;
  positionName: string;
  status?: "aktif" | "nonaktif";
  locked?: boolean;
  version?: number;
  replacesVersion?: number;
  versionGroupId?: string;
  items: KpiIndicatorItem[];
  /** Dari daftar API (tanpa memuat butir): jumlah butir dan total bobot. */
  itemCount?: number;
  totalWeight?: number;
}

export interface ApproverLevelConfig {
  level: 1 | 2 | 3;
  approverId: string | null;
  approverName: string;
  approverInitials?: string;
  avatarTone?: "primary" | "info" | "success" | "warning";
  roleTitle: string;
}

export interface ApproverRule {
  id: string;
  companyId: string;
  companyName: string;
  areaId: string;
  areaName: string;
  updatedAt: string;
  departmentId?: string;
  departmentName?: string;
  levels: ApproverLevelConfig[];
}

export interface AssessmentPermission {
  id: string;
  evaluatorId: string;
  employeeId: string;
  active: boolean;
}

export interface SpecialAssessmentPermission {
  id: string;
  recipientType: "karyawan" | "posisi";
  recipientEmployeeId?: string;
  recipientOrgNodeId?: string;
  companyId: string;
  areaId: string | null; // null = Semua area
  departmentId: string | null; // null = Semua departemen
  positionId?: string | null; // null = Semua jabatan (backend: position_id)
  /** Lama (data seed): tidak dipakai API, backend memakai positionId. */
  positionLevel?: string | null;
  validFrom: string | null; // YYYY-MM-DD or null
  validUntil: string | null; // YYYY-MM-DD or null
  note: string;
  active: boolean;
}

export interface CompanyLevelLimit {
  companyId: string;
  maxLevel: 1 | 2 | 3 | 4 | 5;
}

export type AssessmentStatus = "draft" | "menunggu" | "disetujui" | "ditolak";

export type ApprovalStepStatus = "disetujui" | "menunggu" | "ditolak" | "belum_giliran";

export type EmploymentType = "regular" | "outsourcing" | "intern";

export interface ApprovalStep {
  level: 1 | 2 | 3;
  approverId: string;
  approverName: string;
  status: ApprovalStepStatus;
  timestamp?: string;
  note?: string;
}

export interface RevisionLog {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  type: "submitted" | "approved" | "rejected" | "revised";
}

export interface AssessmentIndicatorScore {
  indicatorId: string;
  name: string;
  description: string;
  unitName: string;
  unitType: "percent" | "unit_inverse" | "unit_direct" | "yes_no";
  target: number | "Ya";
  weight: number;
  realization: number | "Ya" | "Tidak" | null;
  achievementPct: number | null;
  score: number | null;
  weightedValue: number | null;
  flagged?: boolean;
  /** Aturan penghitung untuk pratinjau (identik dengan server). */
  direction?: "higher_better" | "lower_better";
  scoreBasis?: "achievement" | "value";
  scoreRules?: ScoreRule[];
}

export interface Assessment {
  id: string;
  employeeId: string;
  evaluatorId: string;
  evaluatorName: string;
  periodMonth: string;
  periodYear: number;
  periodLabel: string;
  status: AssessmentStatus;
  currentLevel: 1 | 2 | 3 | null;
  totalScore: number;
  evaluatorNote: string;
  updatedAt: string;
  submittedRelative?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectionNote?: string;
  indicators: AssessmentIndicatorScore[];
  approvalFlow: ApprovalStep[];
  revisionHistory: RevisionLog[];
  /** Dari API: info karyawan (snapshot penempatan saat dinilai). */
  employee?: Employee;
  revision?: number;
  isEditable?: boolean;
  canDownloadPdf?: boolean;
  detailsCount?: number;
  /** Apakah pengguna saat ini boleh menyetujui/menolak sekarang (diputuskan server). */
  canApprove?: boolean;
  /** ID pengguna yang pernah menyetujui/menolak (semua revisi), untuk riwayat persetujuan. */
  actedApproverIds?: string[];
  employeeName?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  time: string;
  read: boolean;
  assessmentId?: string;
}

export interface NavItem {
  href?: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  tag?: string;
  disabled?: boolean;
  moduleIdToTrack?: "kpi" | "master" | "setting";
  match: (p: string) => boolean;
}

export interface NavSection {
  title: string | null;
  items: NavItem[];
}
