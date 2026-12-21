"use client";

import { MasterDataCrud } from "@/components/MasterDataCrud";
import { usePerforma } from "@/context/PerformaContext";
import { unitHooks } from "@/hooks/use-master";
import { errorMessage } from "@/lib/errors";
import type { Unit } from "@/lib/types";

export default function MasterSatuanPage() {
  const { showToast } = usePerforma();
  const list = unitHooks.useList();
  const create = unitHooks.useCreate();
  const update = unitHooks.useUpdate();
  const remove = unitHooks.useDelete();

  return (
    <MasterDataCrud<Unit>
      entityTitle="Satuan"
      entityLower="satuan"
      subtitle="Daftar satuan pengukuran indikator KPI"
      ctaLabel="Satuan Baru"
      searchPlaceholder="Cari satuan"
      nameLabel="Nama satuan"
      namePlaceholder="Contoh: Jam"
      activeHelperText="Satuan dapat dipilih pada butir indikator KPI"
      createDescription="Tambahkan satuan pengukuran indikator KPI baru."
      editDescription="Perbarui nama atau status satuan."
      items={list.data ?? []}
      loading={list.isPending}
      errorMessage={list.isError ? errorMessage(list.error) : null}
      getInitialExtra={(unit) => ({
        symbol: unit?.symbol || "",
        type: unit?.type || "unit_direct",
      })}
      renderExtraFields={(extra, setExtra) => (
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="satuan-simbol" className="text-[12px] font-medium text-on-surface">
              Simbol
            </label>
            <input
              id="satuan-simbol"
              type="text"
              maxLength={20}
              value={extra.symbol || ""}
              onChange={(e) => setExtra((prev) => ({ ...prev, symbol: e.target.value }))}
              placeholder="jam"
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="satuan-tipe" className="text-[12px] font-medium text-on-surface">
              Tipe perhitungan
            </label>
            <select
              id="satuan-tipe"
              value={extra.type || "unit_direct"}
              onChange={(e) => setExtra((prev) => ({ ...prev, type: e.target.value }))}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              <option value="percent">Persentase</option>
              <option value="unit_direct">Umum (Naik)</option>
              <option value="unit_inverse">Umum (Turun)</option>
              <option value="yes_no">Ya / Tidak</option>
            </select>
          </div>
        </div>
      )}
      onCreate={async ({ name, active, extra }) => {
        await create.mutateAsync({
          name,
          active,
          symbol: extra.symbol?.trim() || name.toLowerCase().slice(0, 4),
          type: (extra.type as Unit["type"]) || "unit_direct",
        });
        showToast(`Satuan "${name}" berhasil ditambahkan.`);
      }}
      onUpdate={async (unit, { name, active, extra }) => {
        await update.mutateAsync({
          id: unit.id,
          input: {
            name,
            active,
            symbol: extra.symbol?.trim() || unit.symbol,
            type: (extra.type as Unit["type"]) || unit.type,
          },
        });
        showToast(`Satuan "${name}" berhasil diperbarui.`);
      }}
      onDelete={async (unit) => {
        await remove.mutateAsync(unit.id);
        showToast(`Satuan "${unit.name}" telah dihapus.`);
      }}
    />
  );
}
