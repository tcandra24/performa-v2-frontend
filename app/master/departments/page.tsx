"use client";

import { MasterDataCrud } from "@/components/MasterDataCrud";
import { usePerforma } from "@/context/PerformaContext";
import { departmentHooks } from "@/hooks/use-master";
import { errorMessage } from "@/lib/errors";
import type { Department } from "@/lib/types";

export default function MasterDepartemenPage() {
  const { showToast } = usePerforma();
  const list = departmentHooks.useList();
  const create = departmentHooks.useCreate();
  const update = departmentHooks.useUpdate();
  const remove = departmentHooks.useDelete();

  return (
    <MasterDataCrud<Department>
      entityTitle="Departemen"
      entityLower="departemen"
      subtitle="Daftar departemen dalam perusahaan"
      ctaLabel="Departemen Baru"
      searchPlaceholder="Cari departemen"
      nameLabel="Nama departemen"
      namePlaceholder="Contoh: Teknologi Informasi"
      activeHelperText="Departemen dapat dipilih pada struktur dan karyawan"
      createDescription="Tambahkan departemen baru ke dalam organisasi."
      editDescription="Perbarui nama atau status departemen."
      items={list.data ?? []}
      loading={list.isPending}
      errorMessage={list.isError ? errorMessage(list.error) : null}
      onCreate={async ({ name, active }) => {
        await create.mutateAsync({ name, active });
        showToast(`Departemen "${name}" berhasil ditambahkan.`);
      }}
      onUpdate={async (item, { name, active }) => {
        await update.mutateAsync({ id: item.id, input: { name, active } });
        showToast(`Departemen "${name}" berhasil diperbarui.`);
      }}
      onDelete={async (item) => {
        await remove.mutateAsync(item.id);
        showToast(`Departemen "${item.name}" telah dihapus.`);
      }}
    />
  );
}
