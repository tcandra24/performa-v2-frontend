import { mapEmployee, type ApiEmployee } from "@/lib/api/org";
import type { Employee } from "@/lib/types";
import { initialsOf } from "@/lib/api/auth";
import { formatIsoTimestamp } from "@/lib/api/master";

export interface ApiSystemUser {
  id: string;
  name: string;
  email: string;
  employee_id: string | null;
  employee?: ApiEmployee | null;
  roles: string[];
  direct_permissions?: string[];
  email_verified_at?: string | null;
  created_at?: string;
}

export interface SystemUser {
  id: string;
  name: string;
  initials: string;
  email: string;
  employeeId: string | null;
  employee?: Employee;
  roles: string[];
  directPermissions: string[];
  emailVerified: boolean;
  createdAt?: string;
}

export interface AppRole {
  id: string;
  name: string;
  tone: "primary" | "success" | "info" | "warning" | "muted";
  guard: string;
  permissionNames: string[];
  createdAt?: string;
  userCount: number;
  userPreview: { id: string; name: string; initials: string }[];
}

export interface ApiRole {
  id: string;
  name: string;
  guard_name: string;
  created_at?: string;
  permissions?: { name: string }[];
  users_count?: number;
  users_preview?: { id: string; name: string }[];
}

export interface RoleInput {
  name: string;
  permissionNames: string[];
}

export interface AccessPermission {
  id: string;
  name: string;
  guard: string;
  createdAt?: string;
}

export interface ApiPermission {
  id: string;
  name: string;
  guard_name: string;
  created_at?: string;
}

export const mapPermission = (p: ApiPermission): AccessPermission => ({
  id: p.id,
  name: p.name,
  guard: p.guard_name,
  createdAt: formatIsoTimestamp(p.created_at),
});

export interface UserInput {
  name: string;
  email: string;
  /** kosong = tidak diubah (hanya saat ubah) */
  password?: string;
  employeeId: string | null;
  /** id role; undefined = jangan ubah role */
  roleIds?: string[];
  directPermissions?: string[];
}

export const mapUser = (u: ApiSystemUser): SystemUser => ({
  id: u.id,
  name: u.name,
  initials: initialsOf(u.name),
  email: u.email,
  employeeId: u.employee_id,
  employee: u.employee ? mapEmployee(u.employee, null) : undefined,
  roles: u.roles,
  directPermissions: u.direct_permissions ?? [],
  emailVerified: !!u.email_verified_at,
  createdAt: formatIsoTimestamp(u.created_at),
});

const ROLE_TONES: Record<string, AppRole["tone"]> = { admin: "primary", evaluator: "info" };

export const mapRole = (r: ApiRole): AppRole => ({
  id: r.id,
  name: r.name,
  tone: ROLE_TONES[r.name] ?? "muted",
  guard: r.guard_name,
  permissionNames: (r.permissions ?? []).map((p) => p.name),
  createdAt: formatIsoTimestamp(r.created_at),
  userCount: r.users_count ?? 0,
  userPreview: (r.users_preview ?? []).map((u) => ({ ...u, initials: initialsOf(u.name) })),
});

export const toRoleBody = (i: RoleInput) => ({ name: i.name, permissions: i.permissionNames });

export const toUserBody = (i: UserInput) => ({
  name: i.name,
  email: i.email,
  ...(i.password && { password: i.password, password_confirmation: i.password }),
  employee_id: i.employeeId,
  roles: i.roleIds,
  direct_permissions: i.directPermissions,
});
