"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useAuth, useLogout } from "@/hooks/use-auth";
import { MONTH_NAMES } from "@/lib/api/assessments";
import { toUserAccount } from "@/lib/api/auth";
import type { UserAccount } from "@/lib/types";

interface ToastState {
  id: number;
  message: string;
  variant: "success" | "error" | "info";
}

interface PerformaContextValue {
  /** Sesi sudah dicek (siap menampilkan halaman atau mengalihkan ke login). */
  hydrated: boolean;
  currentUser: UserAccount | null;
  can: (permission: string) => boolean;
  logout: () => void;

  selectedPeriod: string;
  setSelectedPeriod: (period: string) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;

  newAssessmentOpen: boolean;
  openNewAssessmentDrawer: () => void;
  closeNewAssessmentDrawer: () => void;

  toast: ToastState | null;
  showToast: (message: string, variant?: "success" | "error" | "info") => void;
  dismissToast: () => void;
}

const PerformaContext = createContext<PerformaContextValue | null>(null);

/** Periode awal = bulan berjalan, mis. "Desember 2026". */
const currentPeriodLabel = () => {
  const now = new Date();
  return `${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`;
};

export function PerformaProvider({ children }: { children: React.ReactNode }) {
  const [selectedPeriod, setSelectedPeriod] = useState(currentPeriodLabel);
  const [globalSearch, setGlobalSearch] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [newAssessmentOpen, setNewAssessmentOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const { user: apiUser, ready: authReady } = useAuth();
  const logoutMut = useLogout();

  const currentUser = useMemo(() => (apiUser ? toUserAccount(apiUser) : null), [apiUser]);
  const can = useCallback((perm: string) => !!apiUser?.permissions.includes(perm), [apiUser]);
  const logout = useCallback(() => logoutMut.mutate(), [logoutMut.mutate]);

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
  const dismissToast = useCallback(() => setToast(null), []);
  const openNewAssessmentDrawer = useCallback(() => setNewAssessmentOpen(true), []);
  const closeNewAssessmentDrawer = useCallback(() => setNewAssessmentOpen(false), []);

  const value = useMemo<PerformaContextValue>(
    () => ({
      hydrated: authReady,
      currentUser,
      can,
      logout,
      selectedPeriod,
      setSelectedPeriod,
      globalSearch,
      setGlobalSearch,
      sidebarCollapsed,
      setSidebarCollapsed,
      newAssessmentOpen,
      openNewAssessmentDrawer,
      closeNewAssessmentDrawer,
      toast,
      showToast,
      dismissToast,
    }),
    [authReady, currentUser, can, logout, selectedPeriod, globalSearch, sidebarCollapsed, newAssessmentOpen, openNewAssessmentDrawer, closeNewAssessmentDrawer, toast, showToast, dismissToast],
  );

  return <PerformaContext.Provider value={value}>{children}</PerformaContext.Provider>;
}

export function usePerforma() {
  const ctx = useContext(PerformaContext);
  if (!ctx) throw new Error("usePerforma must be used within PerformaProvider");
  return ctx;
}
