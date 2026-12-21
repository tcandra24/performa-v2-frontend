"use client";

import { MasterDataCrud } from "@/components/MasterDataCrud";
import { usePerforma } from "@/context/PerformaContext";
import { companyHooks } from "@/hooks/use-master";
import { errorMessage } from "@/lib/errors";
import type { Company } from "@/lib/types";

export default function MasterPerusahaanPage() {
  const { showToast } = usePerforma();
  const list = companyHooks.useList();
  const create = companyHooks.useCreate();
  const update = companyHooks.useUpdate();
  const remove = companyHooks.useDelete();

  return (
    <MasterDataCrud<Company>
      entityTitle="Perusahaan"
      entityLower="perusahaan"
      subtitle="Daftar perusahaan dalam grup organisasi"
      ctaLabel="Perusahaan Baru"
      searchPlaceholder="Cari perusahaan"
      nameLabel="Nama perusahaan"
      namePlaceholder="Contoh: PT Karya Mandiri"
      activeHelperText="Perusahaan dapat dipilih pada struktur dan karyawan"
      createDescription="Tambahkan perusahaan baru ke dalam grup organisasi."
      editDescription="Perbarui nama atau status perusahaan."
      items={list.data ?? []}
      loading={list.isPending}
      errorMessage={list.isError ? errorMessage(list.error) : null}
      onCreate={async ({ name, active }) => {
        await create.mutateAsync({ name, active });
        showToast(`Perusahaan "${name}" berhasil ditambahkan.`);
      }}
      onUpdate={async (item, { name, active }) => {
        await update.mutateAsync({ id: item.id, input: { name, active } });
        showToast(`Perusahaan "${name}" berhasil diperbarui.`);
      }}
      onDelete={async (item) => {
        await remove.mutateAsync(item.id);
        showToast(`Perusahaan "${item.name}" telah dihapus.`);
      }}
    />
  );
}
