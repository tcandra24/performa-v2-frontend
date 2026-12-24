"use client";

import { useMemo } from "react";
import { usePerforma } from "@/context/PerformaContext";
import { canAccess, MODULE_PAGES } from "@/lib/access";
import { APP_MODULES, type AppModuleDefinition } from "@/lib/modules";

/** Modul yang boleh dilihat user, dengan href ke halaman pertama yang boleh dibuka */
export function useAppModules(): AppModuleDefinition[] {
  const { can } = usePerforma();
  return useMemo(
    () =>
      APP_MODULES.flatMap((mod) => {
        const href = MODULE_PAGES[mod.id].find((page) => canAccess(can, page));
        return href ? [{ ...mod, href }] : [];
      }),
    [can],
  );
}
