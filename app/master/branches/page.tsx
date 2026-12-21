"use client";

import { MasterDataCrud } from "@/components/MasterDataCrud";
import { usePerforma } from "@/context/PerformaContext";
import { areaHooks } from "@/hooks/use-master";
import { errorMessage } from "@/lib/errors";
import type { Area } from "@/lib/types";

export default function MasterAreaPage() {
  const { showToast } = usePerforma();
  const list = areaHooks.useList();
  const create = areaHooks.useCreate();
  const update = areaHooks.useUpdate();
  const remove = areaHooks.useDelete();

  return (
    <MasterDataCrud<Area>
      entityTitle="Area"
      entityLower="area"
      subtitle="Daftar area atau cabang perusahaan"
      ctaLabel="Area Baru"
      searchPlaceholder="Cari area"
      nameLabel="Nama area"
      namePlaceholder="Contoh: Cabang Yogyakarta"
      activeHelperText="Area dapat dipilih pada struktur dan karyawan"
      createDescription="Tambahkan area atau cabang perusahaan baru."
      editDescription="Perbarui nama atau status area."
      items={list.data ?? []}
      loading={list.isPending}
      errorMessage={list.isError ? errorMessage(list.error) : null}
      onCreate={async ({ name, active }) => {
        await create.mutateAsync({ name, active });
        showToast(`Area "${name}" berhasil ditambahkan.`);
      }}
      onUpdate={async (item, { name, active }) => {
        await update.mutateAsync({ id: item.id, input: { name, active } });
        showToast(`Area "${name}" berhasil diperbarui.`);
      }}
      onDelete={async (item) => {
        await remove.mutateAsync(item.id);
        showToast(`Area "${item.name}" telah dihapus.`);
      }}
    />
  );
}
