"use client";

import React from "react";
import { usePerforma } from "@/context/PerformaContext";

/** Tampilkan isi hanya bila user punya izin. Ini hanya tampilan; penjaga sebenarnya tetap di API. */
export function Can({ permission, children }: { permission: string; children: React.ReactNode }) {
  const { can } = usePerforma();
  return can(permission) ? <>{children}</> : null;
}
