"use client";

import { useSyncExternalStore } from "react";
import { MONTH_NAMES } from "@/lib/api/assessments";

const subscribe = () => () => {};
const getMonth = () => MONTH_NAMES[new Date().getMonth()];
const getPeriod = () => `${getMonth()} ${new Date().getFullYear()}`;
/** Saat prerender di server waktu "sekarang" belum diketahui */
const getServerValue = () => "";

/** Nama bulan berjalan, mis. "Desember" ("" saat prerender) */
export const useCurrentMonth = (): string => useSyncExternalStore(subscribe, getMonth, getServerValue);

/** Periode berjalan, mis. "Desember 2026" ("" saat prerender) */
export const useCurrentPeriod = (): string => useSyncExternalStore(subscribe, getPeriod, getServerValue);
