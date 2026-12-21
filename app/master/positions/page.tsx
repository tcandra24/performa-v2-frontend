"use client";

import { MasterDataCrud } from "@/components/MasterDataCrud";
import { usePerforma } from "@/context/PerformaContext";
import { positionHooks } from "@/hooks/use-master";
import { errorMessage } from "@/lib/errors";
import type { Position } from "@/lib/types";

const LEVELS = ["Staf", "Analis", "Supervisor", "Manager", "Direktur"];

export default function MasterJabatanPage() {
  const { showToast } = usePerforma();
  const list = positionHooks.useList();
  const create = positionHooks.useCreate();
  const update = positionHooks.useUpdate();
  const remove = positionHooks.useDelete();

  return (
    <MasterDataCrud<Position>
      entityTitle="Jabatan"
      entityLower="jabatan"
      subtitle="Daftar jabatan dan jenjang organisasi"
      ctaLabel="Jabatan Baru"
      searchPlaceholder="Cari jabatan"
      nameLabel="Nama jabatan"
      namePlaceholder="Contoh: Staf Teknologi Informasi"
      activeHelperText="Jabatan dapat dipilih pada struktur dan indikator"
      createDescription="Tambahkan jabatan baru ke dalam organisasi."
      editDescription="Perbarui nama, jenjang, atau status jabatan."
      items={list.data ?? []}
      loading={list.isPending}
      errorMessage={list.isError ? errorMessage(list.error) : null}
      getInitialExtra={(pos) => ({ level: pos?.level || "Staf" })}
      renderExtraFields={(extra, setExtra) => {
        const current = extra.level || "Staf";
        // jenjang dari backend yang di luar daftar standar tetap bisa tampil
        const options = LEVELS.includes(current) ? LEVELS : [...LEVELS, current];
        return (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="jabatan-jenjang" className="text-[12px] font-medium text-on-surface">
              Jenjang
            </label>
            <select
              id="jabatan-jenjang"
              value={current}
              onChange={(e) => setExtra((prev) => ({ ...prev, level: e.target.value }))}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              {options.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        );
      }}
      onCreate={async ({ name, active, extra }) => {
        await create.mutateAsync({ name, active, level: extra.level || "Staf" });
        showToast(`Jabatan "${name}" berhasil ditambahkan.`);
      }}
      onUpdate={async (pos, { name, active, extra }) => {
        await update.mutateAsync({
          id: pos.id,
          input: { name, active, level: extra.level || pos.level || "Staf" },
        });
        showToast(`Jabatan "${name}" berhasil diperbarui.`);
      }}
      onDelete={async (pos) => {
        await remove.mutateAsync(pos.id);
        showToast(`Jabatan "${pos.name}" telah dihapus.`);
      }}
    />
  );
}
