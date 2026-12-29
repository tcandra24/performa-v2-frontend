"use client";

import { Can } from "@/components/Can";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Check, ChevronDown, Eye, EyeOff, KeyRound, MoreVertical, Pencil, Plus, Search, SearchX, Trash2, X } from "lucide-react";
import { FloatingMenu } from "@/components/FloatingMenu";
import { AppShell } from "@/components/AppShell";
import { RightDrawer } from "@/components/RightDrawer";
import { AvatarCircle } from "@/components/StatusBadge";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { ResetPasswordDialog } from "@/components/ResetPasswordDialog";
import { usePerforma } from "@/context/PerformaContext";
import { usePermissions, useRoles, useUserActions } from "@/hooks/use-users";
import { mapUser, type AccessPermission, type ApiSystemUser, type AppRole, type SystemUser, type UserInput } from "@/lib/api/users";
import { mapEmployee, type ApiEmployee } from "@/lib/api/org";
import { useDebounced } from "@/hooks/use-debounced";
import { usePaginated } from "@/hooks/use-paginated";
import { pageWindow } from "@/lib/pagination";
import { qk } from "@/lib/query-keys";
import { ApiError } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import type { Employee } from "@/lib/types";

const PAGE_SIZE = 10;

// referensi kosong yang stabil agar useMemo tidak berulang saat loading
const NO_USERS: SystemUser[] = [];
const NO_ROLES: AppRole[] = [];
const NO_PERMISSIONS: AccessPermission[] = [];

/** nama field validasi backend -> field di form */
const SERVER_FIELDS = { name: "name", email: "email", password: "password", employee_id: "employeeId" } as const;

type EmployeeOption = Employee & { accountId: string | null };
const toOption = (e: ApiEmployee): EmployeeOption => ({ ...mapEmployee(e, null), accountId: e.account_id ?? null });

const employeeLabel = (e: Employee) => `${e.name} — ${e.positionName} • ${e.departmentName} • ${e.areaName}`;

function getRoleBadgeClass(tone: AppRole["tone"]): string {
  switch (tone) {
    case "primary":
      return "bg-primary-soft text-on-primary-soft";
    case "success":
      return "bg-success-soft text-on-success-soft";
    case "info":
      return "bg-info-soft text-on-info-soft";
    case "warning":
      return "bg-warning-soft text-on-warning-soft";
    default:
      return "bg-surface-muted text-on-surface-subtle";
  }
}

export default function PenggunaPage() {
  const { currentUser, showToast } = usePerforma();
  const rolesQ = useRoles();
  const permissionsQ = usePermissions();
  const { create, update, remove } = useUserActions();

  const roles = rolesQ.data ?? NO_ROLES;
  const accessPermissions = permissionsQ.data ?? NO_PERMISSIONS;
  const saving = create.isPending || update.isPending;
  const loadError = rolesQ.error ?? permissionsQ.error;

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [linkFilter, setLinkFilter] = useState<"all" | "linked" | "unlinked">("all");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search.trim());

  // pencarian, filter, dan paginasi dikerjakan server
  const params = {
    page,
    per_page: PAGE_SIZE,
    search: debouncedSearch || undefined,
    role_id: rolesQ.data?.find((r) => r.name === roleFilter)?.id,
    without_role: roleFilter === "__none__" ? 1 : undefined,
    linked: linkFilter === "all" ? undefined : linkFilter === "linked" ? 1 : 0,
  };
  const usersQ = usePaginated<ApiSystemUser, SystemUser>(qk.setting("users-page", params), "/setting/users", params, mapUser);
  const users = usersQ.data?.rows ?? NO_USERS;
  const total = usersQ.data?.total ?? 0;

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  // Drawer state
  const [drawerMode, setDrawerMode] = useState<"create" | "edit" | null>(null);
  const [editingUser, setEditingUser] = useState<SystemUser | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [linkedEmployeeId, setLinkedEmployeeId] = useState<string | null>(null);
  const [empSearch, setEmpSearch] = useState("");
  const [empDropdownOpen, setEmpDropdownOpen] = useState(false);
  const empComboRef = useRef<HTMLDivElement>(null);

  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [directPermissions, setDirectPermissions] = useState<string[]>([]);
  const [directPermSearch, setDirectPermSearch] = useState("");

  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    passwordConfirm?: string;
    employeeId?: string;
    form?: string;
  }>({});

  // Delete confirmation dialog state
  const [deletingUser, setDeletingUser] = useState<SystemUser | null>(null);
  const [resettingUser, setResettingUser] = useState<SystemUser | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (empComboRef.current && !empComboRef.current.contains(e.target as Node)) {
        setEmpDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenuId(null);
        setEmpDropdownOpen(false);
        setDeletingUser(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  const roleMap = useMemo(() => {
    const map = new Map<string, AppRole>();
    roles.forEach((r) => map.set(r.name, r));
    return map;
  }, [roles]);

  const totalPages = usersQ.data?.lastPage ?? 1;
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedUsers = users;
  // mis. pengguna terakhir di halaman terakhir dihapus
  if (usersQ.data && !usersQ.isPlaceholderData && page > totalPages) setPage(totalPages);

  // pilihan karyawan dicari ke server, hanya saat form terbuka
  const debouncedEmpSearch = useDebounced(empSearch.trim());
  const empParams = { per_page: 20, search: debouncedEmpSearch || undefined, with_account: 1 };
  const empQ = usePaginated<ApiEmployee, EmployeeOption>(qk.master("employee-options", empParams), "/master/employees", empParams, toOption, { enabled: drawerMode !== null });
  const filteredEmployeesForCombo = empQ.data?.rows ?? [];
  const [pickedEmployee, setPickedEmployee] = useState<Employee | null>(null);

  const employeeMap = new Map<string, Employee>();
  users.forEach((u) => u.employee && employeeMap.set(u.employee.id, u.employee));
  filteredEmployeesForCombo.forEach((e) => employeeMap.set(e.id, e));
  if (pickedEmployee) employeeMap.set(pickedEmployee.id, pickedEmployee);

  const selectedEmployee = linkedEmployeeId ? employeeMap.get(linkedEmployeeId) || null : null;

  const filteredDirectPermissions = useMemo(() => {
    const q = directPermSearch.trim().toLowerCase();
    return accessPermissions.filter((p) => (q ? p.name.toLowerCase().includes(q) : true));
  }, [accessPermissions, directPermSearch]);

  const isEmployeeTakenByOther = (empId: string) => {
    const owner = filteredEmployeesForCombo.find((e) => e.id === empId)?.accountId;
    return !!owner && owner !== editingUser?.id;
  };

  const openCreateDrawer = () => {
    setOpenMenuId(null);
    setEditingUser(null);
    setName("");
    setEmail("");
    setPassword("");
    setPasswordConfirm("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setLinkedEmployeeId(null);
    setEmpSearch("");
    setEmpDropdownOpen(false);
    setSelectedRoles([]);
    setDirectPermissions([]);
    setDirectPermSearch("");
    setErrors({});
    setDrawerMode("create");
  };

  const openEditDrawer = (user: SystemUser) => {
    setOpenMenuId(null);
    setEditingUser(user);
    setName(user.name);
    setEmail(user.email);
    setPassword("");
    setPasswordConfirm("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setLinkedEmployeeId(user.employeeId);
    setPickedEmployee(user.employee ?? null);
    setEmpSearch("");
    setEmpDropdownOpen(false);
    setSelectedRoles(user.roles ? [...user.roles] : []);
    setDirectPermissions(user.directPermissions ? [...user.directPermissions] : []);
    setDirectPermSearch("");
    setErrors({});
    setDrawerMode("edit");
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setEditingUser(null);
    setEmpDropdownOpen(false);
    setErrors({});
  };

  const toggleRole = (roleName: string) => {
    setSelectedRoles((prev) => (prev.includes(roleName) ? prev.filter((r) => r !== roleName) : [...prev, roleName]));
  };

  const toggleDirectPerm = (permName: string) => {
    setDirectPermissions((prev) => (prev.includes(permName) ? prev.filter((p) => p !== permName) : [...prev, permName]));
  };

  const handleSelectEmployee = (emp: Employee) => {
    setLinkedEmployeeId(emp.id);
    setPickedEmployee(emp);
    setEmpSearch("");
    setEmpDropdownOpen(false);
    if (isEmployeeTakenByOther(emp.id)) {
      setErrors((prev) => ({
        ...prev,
        employeeId: "Karyawan ini sudah terhubung ke akun lain.",
      }));
    } else {
      setErrors((prev) => ({ ...prev, employeeId: undefined }));
    }
  };

  const handleClearEmployee = () => {
    setLinkedEmployeeId(null);
    setEmpSearch("");
    setErrors((prev) => ({ ...prev, employeeId: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const nextErrors: typeof errors = {};

    if (!name.trim()) {
      nextErrors.name = "Nama lengkap wajib diisi.";
    }
    const emailTrimmed = email.trim();
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      nextErrors.email = "Masukkan alamat email yang valid.";
    }

    if (drawerMode === "create") {
      if (password.length < 8) {
        nextErrors.password = "Kata sandi minimal 8 karakter.";
      }
      if (passwordConfirm !== password) {
        nextErrors.passwordConfirm = "Konfirmasi kata sandi tidak cocok.";
      }
    } else if (drawerMode === "edit" && password) {
      if (password.length < 8) {
        nextErrors.password = "Kata sandi minimal 8 karakter.";
      }
      if (passwordConfirm !== password) {
        nextErrors.passwordConfirm = "Konfirmasi kata sandi tidak cocok.";
      }
    }

    if (linkedEmployeeId && isEmployeeTakenByOther(linkedEmployeeId)) {
      nextErrors.employeeId = "Karyawan ini sudah terhubung ke akun lain.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const input: UserInput = {
      name: name.trim(),
      email: emailTrimmed,
      password: password || undefined,
      employeeId: linkedEmployeeId,
      // jangan kirim role bila daftarnya gagal dimuat, supaya role lama tidak terhapus
      roleIds: rolesQ.data ? roles.filter((r) => selectedRoles.includes(r.name)).map((r) => r.id) : undefined,
      directPermissions,
    };

    try {
      if (drawerMode === "create") {
        await create.mutateAsync(input);
        showToast(`Pengguna "${input.name}" berhasil ditambahkan.`);
      } else if (editingUser) {
        await update.mutateAsync({ id: editingUser.id, input });
        showToast(`Pengguna "${input.name}" berhasil diperbarui.`);
      }
      closeDrawer();
    } catch (err) {
      const fields: typeof errors = {};
      if (err instanceof ApiError && err.errors) {
        Object.entries(SERVER_FIELDS).forEach(([server, field]) => {
          const message = err.errors?.[server]?.[0];
          if (message) fields[field] = message;
        });
      }
      setErrors(Object.keys(fields).length > 0 ? fields : { form: errorMessage(err, "Gagal menyimpan pengguna.") });
    }
  };

  const handleConfirmDelete = async () => {
    const user = deletingUser;
    if (!user) return;
    setDeletingUser(null);
    try {
      await remove.mutateAsync(user.id);
      showToast(`Pengguna "${user.name}" telah dihapus.`);
    } catch (err) {
      showToast(errorMessage(err, "Pengguna tidak bisa dihapus."), "error");
    }
  };

  const rangeStart = total === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + PAGE_SIZE, total);

  const renderRoleBadges = (userRoles: string[]) => {
    if (userRoles.length === 0) {
      return <span className="text-[14px] text-on-surface-muted">—</span>;
    }
    const first = userRoles[0];
    const firstRole = roleMap.get(first);
    const extraCount = userRoles.length - 1;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[12px] font-medium whitespace-nowrap ${getRoleBadgeClass(firstRole?.tone || "muted")}`}>{first}</span>
        {extraCount > 0 && (
          <span title={userRoles.slice(1).join(", ")} className="inline-flex px-2 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[11px] font-medium tabular-nums whitespace-nowrap">
            +{extraCount}
          </span>
        )}
      </div>
    );
  };

  const reset = () => {
    setSearch("");
    setRoleFilter("all");
    setPage(1);
  };

  return (
    <AppShell breadcrumbs={[{ label: "Pengaturan" }, { label: "Pengguna" }]}>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 w-full">
        {/* Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-tight text-on-surface leading-8">Pengguna</h1>
            <p className="text-[14px] text-on-surface-muted leading-5">Akun yang dapat masuk ke Performa</p>
          </div>
          <Can permission="user.manage">
            <button
              type="button"
              onClick={openCreateDrawer}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-medium transition-colors shrink-0"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Pengguna Baru</span>
            </button>
          </Can>
        </header>

        {loadError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {errorMessage(loadError)}
          </div>
        )}

        {/* Filter Bar */}
        <section className="bg-surface border border-border rounded-xl p-3.5 sm:p-4 card-shadow grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau email"
              aria-label="Cari nama atau email"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          <select
            aria-label="Filter Role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          >
            <option value="all">Semua Role</option>
            {roles.map((r) => (
              <option key={r.id} value={r.name}>
                {r.name}
              </option>
            ))}
            <option value="__none__">Tanpa role</option>
          </select>
          <select
            aria-label="Filter Keterhubungan karyawan"
            value={linkFilter}
            onChange={(e) => {
              setLinkFilter(e.target.value as "all" | "linked" | "unlinked");
              setPage(1);
            }}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          >
            <option value="all">Semua Keterhubungan</option>
            <option value="linked">Terhubung</option>
            <option value="unlinked">Belum terhubung</option>
          </select>
        </section>

        {usersQ.error && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
            Gagal memuat data: {errorMessage(usersQ.error)}
          </div>
        )}

        {usersQ.isPending || usersQ.isPlaceholderData ? (
          <LoadingSkeleton />
        ) : total === 0 ? (
          !usersQ.error && (
            <section aria-label="Daftar catatan audit kosong" className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
              <div className="px-6 py-16 sm:py-20 flex flex-col items-center text-center gap-3">
                <span className="w-12 h-12 rounded-full bg-surface-muted text-on-surface-muted flex items-center justify-center">
                  <SearchX className="w-6 h-6" aria-hidden="true" />
                </span>
                <h2 className="text-[16px] font-semibold text-on-surface">Belum ada catatan yang cocok.</h2>
                <p className="text-[14px] text-on-surface-muted max-w-md">Coba ubah kata kunci pencarian atau atur ulang filter tanggal dan jenis aksi.</p>
                <button type="button" onClick={reset} className="mt-2 h-9 px-4 rounded-lg border border-border bg-surface hover:bg-surface-muted text-[14px] font-medium text-primary transition-colors cursor-pointer">
                  Reset filter
                </button>
              </div>
            </section>
          )
        ) : (
          <section className="bg-surface border border-border rounded-xl card-shadow overflow-hidden">
            {/* Desktop Table */}
            <div className="hidden md:block w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-subtle border-b border-border">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted whitespace-nowrap">
                      Pengguna
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted whitespace-nowrap">
                      Karyawan terkait
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted whitespace-nowrap">
                      Role
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted whitespace-nowrap">
                      Email terverifikasi
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted whitespace-nowrap">
                      Dibuat
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[12px] font-medium text-on-surface-muted text-right whitespace-nowrap">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginatedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-12 text-center text-[14px] text-on-surface-muted">
                        {usersQ.isPending ? "Memuat data..." : "Tidak ada pengguna yang cocok dengan filter."}
                      </td>
                    </tr>
                  ) : (
                    paginatedUsers.map((user) => {
                      const linkedEmp = user.employeeId ? employeeMap.get(user.employeeId) : undefined;
                      const isSelf = currentUser?.id === user.id;
                      const isEditingRow = drawerMode === "edit" && editingUser?.id === user.id;
                      const isDeletingRow = deletingUser?.id === user.id;
                      const isMenuOpen = openMenuId === user.id;

                      return (
                        <tr key={user.id} className={`transition-colors ${isDeletingRow ? "bg-danger-soft/30" : isEditingRow ? "bg-primary-soft/40" : "hover:bg-surface-subtle"}`}>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3 min-w-50">
                              <AvatarCircle initials={user.initials} tone="primary" size="md" />
                              <div className="flex flex-col min-w-0">
                                <span className="text-[14px] font-medium text-on-surface truncate">{user.name}</span>
                                <span className="text-[12px] text-on-surface-muted truncate">{user.email}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            {linkedEmp ? (
                              <div className="flex flex-col min-w-45">
                                <span className="text-[14px] font-medium text-on-surface">{linkedEmp.name}</span>
                                <span className="text-[12px] text-on-surface-muted">
                                  {linkedEmp.positionName} • {linkedEmp.departmentName} • {linkedEmp.areaName}
                                </span>
                              </div>
                            ) : (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium whitespace-nowrap">Belum terhubung</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">{renderRoleBadges(user.roles || [])}</td>
                          <td className="px-5 py-3.5">
                            {user.emailVerified ? (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-success-soft text-success" aria-label="Terverifikasi" title="Email terverifikasi">
                                <Check className="w-4 h-4" />
                              </span>
                            ) : (
                              <span className="text-[14px] text-on-surface-muted" aria-label="Belum terverifikasi">
                                —
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-[14px] text-on-surface-subtle tabular-nums whitespace-nowrap">{user.createdAt || "—"}</td>
                          <td className="px-5 py-3.5 text-right">
                            <Can permission="user.manage">
                              <button
                                type="button"
                                onClick={(e) => {
                                  setMenuAnchor(e.currentTarget);
                                  setOpenMenuId(isMenuOpen ? null : user.id);
                                }}
                                aria-label={`Menu aksi ${user.name}`}
                                aria-expanded={isMenuOpen}
                                className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors ${
                                  isDeletingRow
                                    ? "text-danger hover:bg-danger-soft/60"
                                    : isEditingRow
                                      ? "text-primary bg-primary-soft/60"
                                      : isMenuOpen
                                        ? "bg-surface-muted text-on-surface"
                                        : "text-on-surface-muted hover:text-on-surface hover:bg-surface-muted"
                                }`}
                              >
                                <MoreVertical className="w-4.5 h-4.5" />
                              </button>
                            </Can>

                            {isMenuOpen && (
                              <FloatingMenu anchor={menuAnchor} onClose={() => setOpenMenuId(null)}>
                                <button type="button" role="menuitem" onClick={() => openEditDrawer(user)} className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-on-surface hover:bg-surface-subtle flex items-center gap-2">
                                  <Pencil className="w-4 h-4 text-on-surface-muted" />
                                  <span>Ubah</span>
                                </button>
                                {!isSelf && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setResettingUser(user);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-on-surface hover:bg-surface-subtle flex items-center gap-2"
                                  >
                                    <KeyRound className="w-4 h-4 text-on-surface-muted" />
                                    <span>Reset kata sandi</span>
                                  </button>
                                )}
                                {isSelf ? (
                                  <div>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      disabled
                                      aria-disabled="true"
                                      title="Anda tidak bisa menghapus akun sendiri"
                                      className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-on-surface-muted opacity-50 cursor-not-allowed flex items-center gap-2"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                      <span>Hapus</span>
                                    </button>
                                    <div role="tooltip" className="mt-0.5 mx-2 mb-1 px-2.5 py-1.5 rounded-md bg-on-surface text-surface text-[11px] leading-4">
                                      Anda tidak bisa menghapus akun sendiri
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setDeletingUser(user);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-danger hover:bg-danger-soft/50 flex items-center gap-2"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    <span>Hapus</span>
                                  </button>
                                )}
                              </FloatingMenu>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-border">
              {paginatedUsers.length === 0 ? (
                <div className="px-4 py-10 text-center text-[14px] text-on-surface-muted">{usersQ.isPending ? "Memuat data..." : "Tidak ada pengguna yang cocok dengan filter."}</div>
              ) : (
                paginatedUsers.map((user) => {
                  const linkedEmp = user.employeeId ? employeeMap.get(user.employeeId) : undefined;
                  const isSelf = currentUser?.id === user.id;
                  const isEditingRow = drawerMode === "edit" && editingUser?.id === user.id;
                  const isDeletingRow = deletingUser?.id === user.id;

                  return (
                    <article key={user.id} className={`p-4 flex flex-col gap-3 transition-colors ${isDeletingRow ? "bg-danger-soft/30" : isEditingRow ? "bg-primary-soft/40" : ""}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <AvatarCircle initials={user.initials} tone="primary" size="md" />
                          <div className="flex flex-col min-w-0">
                            <span className="text-[14px] font-medium text-on-surface truncate">{user.name}</span>
                            <span className="text-[12px] text-on-surface-muted truncate">{user.email}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Can permission="user.manage">
                            <button
                              type="button"
                              onClick={() => openEditDrawer(user)}
                              aria-label={`Ubah ${user.name}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface text-on-surface-subtle hover:text-primary"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </Can>
                          {!isSelf && (
                            <Can permission="user.manage">
                              <button
                                type="button"
                                onClick={() => setResettingUser(user)}
                                aria-label={`Reset kata sandi ${user.name}`}
                                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface text-on-surface-subtle hover:text-primary"
                              >
                                <KeyRound className="w-4 h-4" />
                              </button>
                            </Can>
                          )}
                          <Can permission="user.manage">
                            <button
                              type="button"
                              disabled={isSelf}
                              aria-disabled={isSelf}
                              title={isSelf ? "Anda tidak bisa menghapus akun sendiri" : `Hapus ${user.name}`}
                              aria-label={isSelf ? "Anda tidak bisa menghapus akun sendiri" : `Hapus ${user.name}`}
                              onClick={() => setDeletingUser(user)}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface text-danger hover:bg-danger-soft/50 disabled:text-on-surface-muted disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </Can>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-[12px]">
                        <div className="flex flex-col gap-1 col-span-2">
                          <span className="text-[11px] font-medium uppercase tracking-wide text-on-surface-muted">Karyawan terkait</span>
                          {linkedEmp ? (
                            <div className="flex flex-col">
                              <span className="text-[13px] font-medium text-on-surface">{linkedEmp.name}</span>
                              <span className="text-[12px] text-on-surface-muted">
                                {linkedEmp.positionName} • {linkedEmp.departmentName} • {linkedEmp.areaName}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex w-fit px-2.5 py-0.5 rounded-full bg-surface-muted text-on-surface-subtle text-[12px] font-medium">Belum terhubung</span>
                          )}
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium uppercase tracking-wide text-on-surface-muted">Role</span>
                          {renderRoleBadges(user.roles || [])}
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium uppercase tracking-wide text-on-surface-muted">Status & Dibuat</span>
                          <div className="flex items-center gap-2">
                            {user.emailVerified ? (
                              <span className="inline-flex items-center gap-1 text-[12px] text-success font-medium">
                                <Check className="w-3.5 h-3.5" />
                                Terverifikasi
                              </span>
                            ) : (
                              <span className="text-[12px] text-on-surface-muted">Belum verifikasi</span>
                            )}
                          </div>
                          <span className="text-[12px] text-on-surface-subtle tabular-nums">{user.createdAt || "—"}</span>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {/* Pagination Footer */}
            <footer className="px-4 sm:px-5 py-3.5 border-t border-border bg-surface-subtle flex flex-wrap items-center justify-between gap-3">
              <span className="text-[12px] text-on-surface-muted tabular-nums">
                {rangeStart}-{rangeEnd} dari {total}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage(safePage - 1)}
                  aria-label="Halaman sebelumnya"
                  className="px-2.5 py-1.5 rounded-lg border border-border bg-surface text-[12px] font-medium text-on-surface hover:bg-surface-muted disabled:bg-surface-muted disabled:text-on-surface-muted disabled:cursor-not-allowed transition-colors"
                >
                  Sebelumnya
                </button>
                {pageWindow(safePage, totalPages).map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    aria-current={pNum === safePage ? "page" : undefined}
                    onClick={() => setPage(pNum)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-medium tabular-nums transition-colors ${pNum === safePage ? "bg-primary text-on-primary" : "border border-border bg-surface text-on-surface hover:bg-surface-muted"}`}
                  >
                    {pNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage(safePage + 1)}
                  aria-label="Halaman berikutnya"
                  className="px-2.5 py-1.5 rounded-lg border border-border bg-surface text-[12px] font-medium text-on-surface hover:bg-surface-muted disabled:bg-surface-muted disabled:text-on-surface-muted disabled:cursor-not-allowed transition-colors"
                >
                  Berikutnya
                </button>
              </div>
            </footer>
          </section>
        )}
      </main>

      {/* Create / Edit Right Drawer */}
      <RightDrawer
        open={drawerMode !== null}
        onClose={closeDrawer}
        title={drawerMode === "edit" ? "Ubah Pengguna" : "Pengguna Baru"}
        description={drawerMode === "edit" ? `Perbarui data akun, karyawan terkait, dan hak akses.${editingUser?.createdAt ? ` Terdaftar sejak ${editingUser.createdAt}.` : ""}` : "Buat akun untuk masuk ke Performa."}
        footer={
          <>
            <button type="button" onClick={closeDrawer} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-[14px] font-medium text-on-surface transition-colors">
              Batal
            </button>
            <button
              type="submit"
              form="user-form"
              disabled={saving || rolesQ.isPending}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-[14px] font-medium text-on-primary transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </>
        }
      >
        <form id="user-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
          {errors.form && (
            <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-danger-soft border border-danger/20 text-[13px] text-on-danger-soft">
              {errors.form}
            </div>
          )}

          {/* Section 1: Akun */}
          <section className="flex flex-col gap-4">
            <h3 className="text-[14px] font-semibold text-on-surface">Akun</h3>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-name" className="text-[13px] font-medium text-on-surface">
                Nama lengkap{" "}
                <span className="text-danger" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="user-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                }}
                aria-invalid={Boolean(errors.name)}
                placeholder="Nama lengkap pengguna"
                className={`w-full h-10 px-3 rounded-lg border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${
                  errors.name ? "border-danger focus:ring-danger/20 focus:border-danger" : "border-border focus:ring-primary/20 focus:border-primary"
                }`}
              />
              {errors.name && <span className="text-[12px] text-danger">{errors.name}</span>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-email" className="text-[13px] font-medium text-on-surface">
                Email{" "}
                <span className="text-danger" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="user-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                }}
                aria-invalid={Boolean(errors.email)}
                placeholder="nama@performa.id"
                className={`w-full h-10 px-3 rounded-lg border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${
                  errors.email ? "border-danger focus:ring-danger/20 focus:border-danger" : "border-border focus:ring-primary/20 focus:border-primary"
                }`}
              />
              {errors.email && <span className="text-[12px] text-danger">{errors.email}</span>}
              <span className="text-[12px] text-on-surface-muted">Dipakai untuk masuk</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-password" className="text-[13px] font-medium text-on-surface">
                {drawerMode === "edit" ? "Kata sandi baru" : "Kata sandi"}{" "}
                {drawerMode === "create" && (
                  <span className="text-danger" aria-hidden="true">
                    *
                  </span>
                )}
              </label>
              <div className="relative">
                <input
                  id="user-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
                  }}
                  aria-invalid={Boolean(errors.password)}
                  placeholder="••••••••"
                  className={`w-full h-10 pl-3 pr-10 rounded-lg border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${
                    errors.password ? "border-danger focus:ring-danger/20 focus:border-danger" : "border-border focus:ring-primary/20 focus:border-primary"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-on-surface"
                >
                  {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
              {errors.password && <span className="text-[12px] text-danger">{errors.password}</span>}
              <span className="text-[12px] text-on-surface-muted">{drawerMode === "edit" ? "Kosongkan jika tidak ingin mengubah kata sandi" : "Minimal 8 karakter"}</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-password-confirm" className="text-[13px] font-medium text-on-surface">
                Konfirmasi kata sandi
              </label>
              <div className="relative">
                <input
                  id="user-password-confirm"
                  type={showConfirmPassword ? "text" : "password"}
                  value={passwordConfirm}
                  onChange={(e) => {
                    setPasswordConfirm(e.target.value);
                    if (errors.passwordConfirm) setErrors((p) => ({ ...p, passwordConfirm: undefined }));
                  }}
                  aria-invalid={Boolean(errors.passwordConfirm)}
                  placeholder="••••••••"
                  className={`w-full h-10 pl-3 pr-10 rounded-lg border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${
                    errors.passwordConfirm ? "border-danger focus:ring-danger/20 focus:border-danger" : "border-border focus:ring-primary/20 focus:border-primary"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? "Sembunyikan konfirmasi kata sandi" : "Tampilkan konfirmasi kata sandi"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-on-surface"
                >
                  {showConfirmPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
              {errors.passwordConfirm && <span className="text-[12px] text-danger">{errors.passwordConfirm}</span>}
            </div>
          </section>

          {/* Section 2: Hubungan dengan karyawan */}
          <section className="flex flex-col gap-3 pt-4 border-t border-border">
            <h3 className="text-[14px] font-semibold text-on-surface">Hubungan dengan karyawan</h3>

            <div className="flex flex-col gap-1.5" ref={empComboRef}>
              <label htmlFor="linked-employee" className="text-[13px] font-medium text-on-surface">
                Karyawan terkait
              </label>
              <div className="relative">
                <Search className="w-4.5 h-4.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="linked-employee"
                  type="text"
                  value={selectedEmployee ? employeeLabel(selectedEmployee) : empSearch}
                  onFocus={() => setEmpDropdownOpen(true)}
                  onChange={(e) => {
                    setEmpSearch(e.target.value);
                    setEmpDropdownOpen(true);
                    if (linkedEmployeeId) {
                      setLinkedEmployeeId(null);
                      setErrors((prev) => ({ ...prev, employeeId: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(errors.employeeId)}
                  placeholder="Cari karyawan..."
                  className={`w-full h-10 pl-9 pr-14 rounded-lg border bg-surface text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 ${
                    errors.employeeId ? "border-danger focus:ring-danger/20 focus:border-danger" : "border-border focus:ring-primary/20 focus:border-primary"
                  }`}
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {(linkedEmployeeId || empSearch) && (
                    <button type="button" onClick={handleClearEmployee} aria-label="Hapus keterhubungan karyawan" className="p-0.5 rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-muted">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <ChevronDown className={`w-4 h-4 text-on-surface-muted transition-transform pointer-events-none ${empDropdownOpen ? "rotate-180" : ""}`} />
                </div>
              </div>

              {empDropdownOpen && (
                <div role="listbox" aria-label="Pilihan karyawan" className="max-h-56 overflow-y-auto rounded-lg border border-border bg-surface card-shadow divide-y divide-border">
                  <button
                    type="button"
                    role="option"
                    aria-selected={linkedEmployeeId === null}
                    onClick={() => {
                      handleClearEmployee();
                      setEmpDropdownOpen(false);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-surface-subtle flex items-center justify-between gap-2 text-[13px] text-on-surface-subtle"
                  >
                    <span>Belum terhubung</span>
                    {linkedEmployeeId === null && <Check className="w-4 h-4 text-primary shrink-0" />}
                  </button>
                  {filteredEmployeesForCombo.length === 0 ? (
                    <div className="px-3.5 py-3 text-[13px] text-on-surface-muted">{empQ.isFetching ? "Mencari..." : "Karyawan tidak ditemukan."}</div>
                  ) : (
                    filteredEmployeesForCombo.map((emp) => {
                      const selected = linkedEmployeeId === emp.id;
                      const taken = isEmployeeTakenByOther(emp.id);
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => handleSelectEmployee(emp)}
                          className={`w-full px-3.5 py-2.5 text-left flex items-center gap-3 transition-colors ${selected ? "bg-primary-soft/50" : "hover:bg-surface-subtle"}`}
                        >
                          <AvatarCircle initials={emp.initials} tone={emp.avatarTone} size="md" />
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="text-[13px] font-medium text-on-surface truncate">
                              {emp.name}
                              {taken && <span className="ml-1.5 text-[11px] font-normal text-warning">(Terhubung)</span>}
                            </span>
                            <span className="text-[12px] text-on-surface-muted truncate">
                              {emp.positionName} • {emp.departmentName} • {emp.areaName}
                            </span>
                          </div>
                          {selected && <Check className="w-4 h-4 text-primary shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {errors.employeeId && <span className="text-[12px] text-danger">{errors.employeeId}</span>}
              <span className="text-[12px] leading-4 text-on-surface-muted">Dibutuhkan agar pengguna bisa menilai atau berada pada struktur organisasi. Satu karyawan hanya bisa dihubungkan ke satu akun.</span>
            </div>
          </section>

          {/* Section 3: Hak akses */}
          <section className="flex flex-col gap-3 pt-4 border-t border-border">
            <h3 className="text-[14px] font-semibold text-on-surface">Hak akses</h3>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-medium text-on-surface">Role</span>
              <div className="flex flex-wrap items-center gap-2">
                {roles.map((role) => {
                  const active = selectedRoles.includes(role.name);
                  return (
                    <button
                      key={role.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleRole(role.name)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[13px] font-medium transition-colors ${
                        active ? "border-primary bg-primary-soft text-on-primary-soft" : "border-border bg-surface text-on-surface-subtle hover:bg-surface-subtle"
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{role.name}</span>
                    </button>
                  );
                })}
              </div>
              <span className="text-[12px] text-on-surface-muted">Izin akses mengikuti role yang dipilih</span>
            </div>

            {/* Collapsible Direct Permissions */}
            <details className="rounded-lg border border-border bg-surface-subtle group">
              <summary className="px-3.5 py-2.5 cursor-pointer list-none text-[13px] font-medium text-on-surface flex items-center justify-between gap-2">
                <span>
                  Izin langsung (lanjutan)
                  {directPermissions.length > 0 && <span className="ml-2 px-1.5 py-0.5 rounded-full bg-primary-soft text-on-primary-soft text-[11px] tabular-nums">{directPermissions.length}</span>}
                </span>
                <ChevronDown className="w-4 h-4 text-on-surface-muted transition-transform group-open:rotate-180" />
              </summary>
              <div className="px-3.5 pb-3.5 pt-2 border-t border-border flex flex-col gap-2.5">
                <p className="text-[12px] text-on-surface-muted">Gunakan hanya untuk pengecualian</p>
                <input
                  type="search"
                  value={directPermSearch}
                  onChange={(e) => setDirectPermSearch(e.target.value)}
                  placeholder="Cari izin akses..."
                  aria-label="Cari izin akses"
                  className="w-full h-9 px-3 rounded-lg border border-border bg-surface text-[13px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
                <div className="max-h-40 overflow-y-auto flex flex-col gap-2 pr-1">
                  {filteredDirectPermissions.length === 0 ? (
                    <span className="text-[12px] text-on-surface-muted py-1">Tidak ada izin ditemukan.</span>
                  ) : (
                    filteredDirectPermissions.map((perm) => (
                      <label key={perm.id} className="flex items-center gap-2 text-[13px] font-mono text-on-surface cursor-pointer">
                        <input type="checkbox" checked={directPermissions.includes(perm.name)} onChange={() => toggleDirectPerm(perm.name)} className="rounded border-border text-primary focus:ring-primary/30" />
                        <span>{perm.name}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            </details>
          </section>
        </form>
      </RightDrawer>

      {resettingUser && <ResetPasswordDialog user={resettingUser} onClose={() => setResettingUser(null)} />}

      {/* Centered Delete Confirmation Dialog */}
      <AnimatePresence>
        {deletingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onClick={() => setDeletingUser(null)} className="fixed inset-0 bg-on-surface/40" aria-hidden="true" />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-user-title"
              aria-describedby="delete-user-desc"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="relative z-10 w-full max-w-110 bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-5"
            >
              <div className="flex items-start gap-4">
                <span className="w-10 h-10 rounded-full bg-danger-soft text-danger flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </span>
                <div className="flex flex-col gap-1.5 min-w-0">
                  <h2 id="delete-user-title" className="text-[16px] font-semibold text-on-surface leading-6">
                    Hapus pengguna?
                  </h2>
                  <p id="delete-user-desc" className="text-[14px] text-on-surface-subtle leading-5">
                    Akun tidak bisa masuk lagi. Pengguna yang sudah tercatat pada penilaian tidak bisa dihapus.
                  </p>
                  <p className="text-[12px] text-on-surface-muted mt-0.5">
                    {deletingUser.name} ({deletingUser.email})
                  </p>
                </div>
              </div>

              <footer className="flex items-center justify-end gap-2.5 pt-1">
                <button type="button" onClick={() => setDeletingUser(null)} className="px-4 py-2 rounded-lg bg-surface border border-border hover:bg-surface-subtle text-[14px] font-medium text-on-surface transition-colors">
                  Batal
                </button>
                <button type="button" onClick={handleConfirmDelete} className="px-4 py-2 rounded-lg bg-danger hover:bg-danger/90 text-[14px] font-medium text-on-danger transition-colors">
                  Hapus
                </button>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
