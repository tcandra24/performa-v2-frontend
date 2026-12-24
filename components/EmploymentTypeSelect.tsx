import { EMPLOYMENT_TYPES } from "@/lib/employment";
import type { EmploymentType } from "@/lib/types";

/** Pilihan jenis karyawan untuk form tambah/ubah karyawan. */
export function EmploymentTypeSelect({ id, value, onChange }: { id: string; value: EmploymentType; onChange: (value: EmploymentType) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[12px] font-medium text-on-surface">
        Jenis karyawan
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as EmploymentType)} className="w-full px-3 py-2 rounded border border-border bg-surface text-[14px] text-on-surface focus:outline-none focus:border-primary">
        {EMPLOYMENT_TYPES.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </select>
    </div>
  );
}
