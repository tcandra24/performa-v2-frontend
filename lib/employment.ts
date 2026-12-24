import type { EmploymentType } from "@/lib/types";

export interface EmploymentTypeMeta {
  value: EmploymentType;
  /** Nama lengkap (pilihan form, filter, tooltip). */
  label: string;
  /** Teks pendek pada penanda. */
  short: string;
  /** Kelas warna penanda (token tema). */
  badge: string;
}

export const EMPLOYMENT_TYPES: EmploymentTypeMeta[] = [
  { value: "regular", label: "Karyawan", short: "Karyawan", badge: "bg-surface-muted text-on-surface-subtle" },
  { value: "intern", label: "Magang", short: "Magang", badge: "bg-info-soft text-on-info-soft" },
  { value: "outsourcing", label: "Outsourcing (OS)", short: "OS", badge: "bg-warning-soft text-on-warning-soft" },
];

export const EMPLOYMENT_TYPE_META: Record<EmploymentType, EmploymentTypeMeta> = {
  regular: EMPLOYMENT_TYPES[0],
  intern: EMPLOYMENT_TYPES[1],
  outsourcing: EMPLOYMENT_TYPES[2],
};

/** Data tanpa jenis (mis. dari snapshot penilaian lama) dianggap karyawan biasa. */
export const employmentTypeOf = (value?: EmploymentType | null): EmploymentType => value ?? "regular";
