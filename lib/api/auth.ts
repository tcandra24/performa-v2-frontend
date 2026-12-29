import { api, bffApi } from "@/lib/api";
import type { UserAccount } from "@/lib/types";
import { capitalizeWords } from "@titocandradev/neatcore";
export interface ApiUser {
  id: string; // UUID
  name: string;
  email: string;
  employee_id: string | null;
  employee?: Record<string, unknown> | null;
  roles: string[];
  permissions: string[];
  must_change_password?: boolean;
}

export const authApi = {
  // login & logout lewat handler Next (mengatur cookie httpOnly); token tidak dikembalikan ke browser
  login: (login: string, password: string) =>
    bffApi<{ user: ApiUser }>("/auth/login", {
      method: "POST",
      body: { login, password },
      silent401: true,
    }),
  logout: () => bffApi("/auth/logout", { method: "POST", silent401: true }),
  // /auth/me lewat proxy; 401 artinya belum login (ditangani di useAuth)
  me: () => api<{ data: ApiUser }>("/auth/me", { silent401: true }),
};

export const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");

export const toUserAccount = (u: ApiUser): UserAccount => ({
  id: String(u.id),
  name: u.name,
  email: u.email,
  password: "",
  initials: initialsOf(u.name),
  roleLabel: capitalizeWords(u.roles[0]) ?? "Pengguna",
  roleType: u.roles.includes("admin") ? "admin" : "penilai",
  roles: u.roles.map((role) => capitalizeWords(role)),
  avatarTone: "primary",
  mustChangePassword: !!u.must_change_password,
});
