import { EMPLOYMENT_TYPE_META, employmentTypeOf } from "@/lib/employment";
import type { EmploymentType } from "@/lib/types";

/** Penanda jenis karyawan: Karyawan / Magang / OS (outsourcing). */
export function EmploymentBadge({ type, size = "md", className = "" }: { type?: EmploymentType | null; size?: "sm" | "md"; className?: string }) {
  const meta = EMPLOYMENT_TYPE_META[employmentTypeOf(type)];
  return (
    <span title={meta.label} className={`inline-flex items-center rounded-full font-medium whitespace-nowrap ${size === "sm" ? "px-2 py-0 text-[11px] leading-4" : "px-2.5 py-0.5 text-[12px]"} ${meta.badge} ${className}`}>
      {meta.short}
    </span>
  );
}
